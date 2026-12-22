import {
  buildDefaultParams,
  getComponentDefinition,
  validateParameterValue,
} from '../../content/virtualLab/componentRegistry';
import {
  analyzeCircuitGraph,
  validateConnection,
} from './circuitGraph';
import {
  getComponentImpedanceSupport,
  validateImpedanceOhm,
} from './impedanceModel';
import {
  getComponentNoiseSupport,
  validateNoiseBandwidthHz,
  validateNoiseFigureDb,
  validateTemperatureK,
} from './noiseModel';
import { clampZoom, DEFAULT_VIEWPORT } from './virtualLabState';
import type {
  TerminalSignalDomain,
  VirtualComponentInstance,
  VirtualConnection,
  VirtualLabState,
  VirtualLabViewport,
  VirtualParameterValue,
} from '../../types/virtualLab';
import {
  CIRCUIT_DESIGN_EXPORT_FORMAT,
  CIRCUIT_DESIGN_SCHEMA_VERSION,
  CIRCUIT_DESIGN_STORAGE_BACKUP_KEY,
  CIRCUIT_DESIGN_STORAGE_KEY,
  MAX_DESIGN_COMPONENTS,
  MAX_DESIGN_CONNECTIONS,
  MAX_DESIGN_DESCRIPTION_LENGTH,
  MAX_DESIGN_IMPORT_BYTES,
  MAX_DESIGN_TITLE_LENGTH,
  MAX_SAVED_DESIGNS,
  type CircuitDesignCategory,
  type CircuitDesignCategoryMeta,
  type CircuitDesignComponentSnapshot,
  type CircuitDesignConnectionSnapshot,
  type CircuitDesignExport,
  type CircuitDesignFilterOptions,
  type CircuitDesignSnapshot,
  type CircuitDesignValidationIssue,
  type CircuitDesignValidationResult,
  type CircuitDesignsStore,
  type CircuitTemplateDefinition,
  type DesignStorageResult,
  type VirtualLabCircuitDesign,
} from '../../types/virtualLabDesigns';
import type { ComponentImpedanceConfig } from '../../types/virtualLabImpedance';
import type { ComponentNoiseConfig } from '../../types/virtualLabNoise';

export const CIRCUIT_DESIGN_CATEGORIES: readonly CircuitDesignCategoryMeta[] = [
  {
    id: 'general',
    label: 'General Sandbox',
    shortLabel: 'General',
    description: 'General-purpose analog workbench circuits and quick experiments.',
  },
  {
    id: 'signal-generation',
    label: 'Signal Generation',
    shortLabel: 'Signals',
    description: 'Baseband sources, carriers, and oscilloscope/spectrum calibration.',
  },
  {
    id: 'amplitude-modulation',
    label: 'Amplitude Modulation',
    shortLabel: 'AM / DSB / SSB',
    description: 'Conventional AM, DSB-SC, SSB generation, and detection chains.',
  },
  {
    id: 'angle-modulation',
    label: 'Angle Modulation',
    shortLabel: 'FM / PM',
    description: 'Constant-envelope FM/PM modulation and Carson bandwidth inspection.',
  },
  {
    id: 'filtering',
    label: 'Analog Filtering',
    shortLabel: 'Filtering',
    description: 'Low-pass and band-pass frequency-response and selectivity circuits.',
  },
  {
    id: 'noise-and-channels',
    label: 'Noise & Channels',
    shortLabel: 'Noise / SNR',
    description: 'AWGN channels, path attenuation, and signal-to-noise experiments.',
  },
  {
    id: 'receiver-chains',
    label: 'Receiver Chains',
    shortLabel: 'Receivers',
    description: 'Multi-stage analog receiver links with impedance and Friis noise modeling.',
  },
] as const;

const VALID_CATEGORY_IDS = new Set<string>(CIRCUIT_DESIGN_CATEGORIES.map((c) => c.id));
const VALID_DOMAINS = new Set<TerminalSignalDomain>(['baseband', 'passband', 'any', 'control']);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function getDesignCategoryMeta(category: CircuitDesignCategory): CircuitDesignCategoryMeta {
  return (
    CIRCUIT_DESIGN_CATEGORIES.find((meta) => meta.id === category) ??
    CIRCUIT_DESIGN_CATEGORIES[0]
  );
}

// ── Safe Primitive & Object Helpers ──────────────────────────────────

function isSafePlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function safeKeys(obj: Record<string, unknown>): string[] {
  return Object.keys(obj).filter((k) => !FORBIDDEN_KEYS.has(k));
}

function sanitizeText(raw: string, maxLength: number): string {
  // Remove ASCII control characters (except standard space) to keep labels safe and clean
  let cleaned = '';
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (code >= 0x20 && code !== 0x7f) {
      cleaned += raw[i];
    } else if (code === 0x09 || code === 0x0a || code === 0x0d) {
      cleaned += ' ';
    }
  }
  return cleaned.trim().slice(0, maxLength);
}

function generateUniqueId(prefix: string): string {
  const rand =
    typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function'
      ? globalThis.crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function isFiniteCoord(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 100000;
}

function isPositiveDimension(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 24 && value <= 2000;
}

function cleanOptionalImpedance(
  raw: ComponentImpedanceConfig | undefined
): ComponentImpedanceConfig | undefined {
  if (!raw) return undefined;
  const cleaned: ComponentImpedanceConfig = {};
  if (raw.sourceImpedanceOhm !== undefined && raw.sourceImpedanceOhm !== null) {
    cleaned.sourceImpedanceOhm = raw.sourceImpedanceOhm;
  }
  if (raw.loadImpedanceOhm !== undefined && raw.loadImpedanceOhm !== null) {
    cleaned.loadImpedanceOhm = raw.loadImpedanceOhm;
  }
  if (raw.referenceImpedanceOhm !== undefined && raw.referenceImpedanceOhm !== null) {
    cleaned.referenceImpedanceOhm = raw.referenceImpedanceOhm;
  }
  if (raw.portImpedanceOhm !== undefined && raw.portImpedanceOhm !== null) {
    cleaned.portImpedanceOhm = raw.portImpedanceOhm;
  }
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

function cleanOptionalNoise(
  raw: ComponentNoiseConfig | undefined
): ComponentNoiseConfig | undefined {
  if (!raw) return undefined;
  const cleaned: ComponentNoiseConfig = {};
  if (raw.noiseFigureDb !== undefined && raw.noiseFigureDb !== null) {
    cleaned.noiseFigureDb = raw.noiseFigureDb;
  }
  if (raw.noiseTemperatureK !== undefined && raw.noiseTemperatureK !== null) {
    cleaned.noiseTemperatureK = raw.noiseTemperatureK;
  }
  if (raw.referenceTempK !== undefined && raw.referenceTempK !== null) {
    cleaned.referenceTempK = raw.referenceTempK;
  }
  if (raw.noiseBandwidthHz !== undefined && raw.noiseBandwidthHz !== null) {
    cleaned.noiseBandwidthHz = raw.noiseBandwidthHz;
  }
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

function deepCloneSnapshot(snapshot: CircuitDesignSnapshot): CircuitDesignSnapshot {
  return {
    components: snapshot.components.map((c) => ({
      id: c.id,
      definitionType: c.definitionType,
      displayName: c.displayName,
      position: { x: c.position.x, y: c.position.y },
      dimensions: { width: c.dimensions.width, height: c.dimensions.height },
      params: { ...c.params },
      ...(c.impedance ? { impedance: { ...c.impedance } } : {}),
      ...(c.noise ? { noise: { ...c.noise } } : {}),
    })),
    connections: snapshot.connections.map((conn) => ({
      id: conn.id,
      sourceComponentId: conn.sourceComponentId,
      sourceTerminalId: conn.sourceTerminalId,
      targetComponentId: conn.targetComponentId,
      targetTerminalId: conn.targetTerminalId,
      signalDomain: conn.signalDomain,
      ...(conn.label !== undefined ? { label: conn.label } : {}),
    })),
    workspace: {
      gridSnapEnabled: Boolean(snapshot.workspace.gridSnapEnabled),
      ...(snapshot.workspace.viewport
        ? {
            viewport: {
              panX: Math.round(snapshot.workspace.viewport.panX),
              panY: Math.round(snapshot.workspace.viewport.panY),
              zoom: clampZoom(snapshot.workspace.viewport.zoom),
            },
          }
        : {}),
    },
  };
}

// ── Serialization & Dirty-State Signature ────────────────────────────

/**
 * Extracts only the persistent circuit-design snapshot from live workspace state.
 * Transient simulation outputs, logs, selections, drafts, and run state are omitted.
 */
export function serializeWorkspaceToSnapshot(
  state: Pick<VirtualLabState, 'components' | 'connections' | 'gridSnapEnabled' | 'viewport'>
): CircuitDesignSnapshot {
  const components: CircuitDesignComponentSnapshot[] = state.components.map((comp) => {
    const impedance = cleanOptionalImpedance(comp.impedance);
    const noise = cleanOptionalNoise(comp.noise);
    return {
      id: comp.id,
      definitionType: comp.definitionType,
      displayName: comp.displayName,
      position: { x: comp.position.x, y: comp.position.y },
      dimensions: { width: comp.dimensions.width, height: comp.dimensions.height },
      params: { ...comp.params },
      ...(impedance ? { impedance } : {}),
      ...(noise ? { noise } : {}),
    };
  });

  const connections: CircuitDesignConnectionSnapshot[] = state.connections.map((conn) => ({
    id: conn.id,
    sourceComponentId: conn.sourceComponentId,
    sourceTerminalId: conn.sourceTerminalId,
    targetComponentId: conn.targetComponentId,
    targetTerminalId: conn.targetTerminalId,
    signalDomain: conn.signalDomain,
    ...(conn.label !== undefined ? { label: conn.label } : {}),
  }));

  return {
    components,
    connections,
    workspace: {
      gridSnapEnabled: state.gridSnapEnabled,
      viewport: {
        panX: Math.round(state.viewport.panX),
        panY: Math.round(state.viewport.panY),
        zoom: clampZoom(state.viewport.zoom),
      },
    },
  };
}

function stableSortObject(obj: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!obj) return {};
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(obj).sort()) {
    const val = obj[key];
    if (val !== undefined && val !== null) {
      sorted[key] = val;
    }
  }
  return sorted;
}

/**
 * Deterministic structural signature used to detect unsaved circuit changes.
 * Ignores viewport pan/zoom so students can inspect a saved design without
 * triggering false "unsaved changes" warnings.
 */
export function computeDesignSignature(snapshot: CircuitDesignSnapshot): string {
  const normalizedComponents = [...snapshot.components]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((c) => ({
      id: c.id,
      t: c.definitionType,
      n: c.displayName,
      x: c.position.x,
      y: c.position.y,
      w: c.dimensions.width,
      h: c.dimensions.height,
      p: stableSortObject(c.params as Record<string, unknown>),
      z: stableSortObject(c.impedance as Record<string, unknown> | undefined),
      nf: stableSortObject(c.noise as Record<string, unknown> | undefined),
    }));

  const normalizedConnections = [...snapshot.connections]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((conn) => ({
      id: conn.id,
      sc: conn.sourceComponentId,
      st: conn.sourceTerminalId,
      tc: conn.targetComponentId,
      tt: conn.targetTerminalId,
      d: conn.signalDomain,
      l: conn.label ?? '',
    }));

  return JSON.stringify({
    c: normalizedComponents,
    w: normalizedConnections,
    g: Boolean(snapshot.workspace.gridSnapEnabled),
  });
}

// ── Strict Validation ────────────────────────────────────────────────

function validateImpedanceObject(
  raw: unknown,
  definitionType: string,
  componentId: string,
  issues: CircuitDesignValidationIssue[]
): ComponentImpedanceConfig | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (!isSafePlainObject(raw)) {
    issues.push({
      severity: 'error',
      code: 'invalid-impedance',
      targetId: componentId,
      message: `Component "${componentId}" has malformed impedance configuration.`,
    });
    return undefined;
  }

  const support = getComponentImpedanceSupport(definitionType);
  const fields: Array<{
    key: keyof ComponentImpedanceConfig;
    label: string;
    supported: boolean;
  }> = [
    { key: 'sourceImpedanceOhm', label: 'source impedance (Rs)', supported: support.supportsSource },
    { key: 'loadImpedanceOhm', label: 'load impedance (RL)', supported: support.supportsLoad },
    { key: 'referenceImpedanceOhm', label: 'reference impedance (R0)', supported: support.supportsReference },
    { key: 'portImpedanceOhm', label: 'port impedance (R0)', supported: support.supportsPort },
  ];

  const allowedKeys = new Set<string>(fields.map((f) => f.key));
  for (const key of safeKeys(raw)) {
    if (!allowedKeys.has(key)) {
      issues.push({
        severity: 'error',
        code: 'unsupported-impedance',
        targetId: componentId,
        message: `Component "${componentId}" contains unknown impedance field "${key}".`,
      });
    }
  }

  const result: ComponentImpedanceConfig = {};
  for (const field of fields) {
    const val = raw[field.key];
    if (val === undefined || val === null) continue;
    if (!field.supported) {
      issues.push({
        severity: 'error',
        code: 'unsupported-impedance',
        targetId: componentId,
        message: `Component "${componentId}" (${definitionType}) does not support ${field.label}.`,
      });
      continue;
    }
    const check = validateImpedanceOhm(val);
    if (!check.valid || check.value === null) {
      issues.push({
        severity: 'error',
        code: 'invalid-impedance',
        targetId: componentId,
        message: `Component "${componentId}" has invalid ${field.label}: ${check.error ?? 'must be > 0 Ω.'}`,
      });
      continue;
    }
    result[field.key] = check.value;
  }

  return Object.keys(result).length > 0 ? result : undefined;
}

function validateNoiseObject(
  raw: unknown,
  definitionType: string,
  componentId: string,
  issues: CircuitDesignValidationIssue[]
): ComponentNoiseConfig | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (!isSafePlainObject(raw)) {
    issues.push({
      severity: 'error',
      code: 'invalid-noise',
      targetId: componentId,
      message: `Component "${componentId}" has malformed noise configuration.`,
    });
    return undefined;
  }

  const support = getComponentNoiseSupport(definitionType);
  const allowedKeys = new Set([
    'noiseFigureDb',
    'noiseTemperatureK',
    'referenceTempK',
    'noiseBandwidthHz',
  ]);

  for (const key of safeKeys(raw)) {
    if (!allowedKeys.has(key)) {
      issues.push({
        severity: 'error',
        code: 'unsupported-noise',
        targetId: componentId,
        message: `Component "${componentId}" contains unknown noise field "${key}".`,
      });
    }
  }

  const result: ComponentNoiseConfig = {};

  if (raw.noiseFigureDb !== undefined && raw.noiseFigureDb !== null) {
    if (!support.supportsNoiseFigure) {
      issues.push({
        severity: 'error',
        code: 'unsupported-noise',
        targetId: componentId,
        message: `Component "${componentId}" (${definitionType}) does not support noise figure (NF).`,
      });
    } else {
      const check = validateNoiseFigureDb(raw.noiseFigureDb);
      if (!check.valid || check.value === null) {
        issues.push({
          severity: 'error',
          code: 'invalid-noise',
          targetId: componentId,
          message: `Component "${componentId}" has invalid noise figure: ${check.error ?? 'invalid value.'}`,
        });
      } else {
        result.noiseFigureDb = check.value;
      }
    }
  }

  if (raw.noiseTemperatureK !== undefined && raw.noiseTemperatureK !== null) {
    if (!support.supportsNoiseTemp) {
      issues.push({
        severity: 'error',
        code: 'unsupported-noise',
        targetId: componentId,
        message: `Component "${componentId}" (${definitionType}) does not support noise temperature (Te).`,
      });
    } else {
      const check = validateTemperatureK(raw.noiseTemperatureK, true);
      if (!check.valid || check.value === null) {
        issues.push({
          severity: 'error',
          code: 'invalid-noise',
          targetId: componentId,
          message: `Component "${componentId}" has invalid noise temperature: ${check.error ?? 'invalid value.'}`,
        });
      } else {
        result.noiseTemperatureK = check.value;
      }
    }
  }

  if (raw.referenceTempK !== undefined && raw.referenceTempK !== null) {
    if (!support.supportsReferenceTemp) {
      issues.push({
        severity: 'error',
        code: 'unsupported-noise',
        targetId: componentId,
        message: `Component "${componentId}" (${definitionType}) does not support reference/physical temperature (T).`,
      });
    } else {
      const check = validateTemperatureK(raw.referenceTempK, false);
      if (!check.valid || check.value === null) {
        issues.push({
          severity: 'error',
          code: 'invalid-noise',
          targetId: componentId,
          message: `Component "${componentId}" has invalid reference temperature: ${check.error ?? 'invalid value.'}`,
        });
      } else {
        result.referenceTempK = check.value;
      }
    }
  }

  if (raw.noiseBandwidthHz !== undefined && raw.noiseBandwidthHz !== null) {
    if (!support.supportsReferenceTemp && !support.supportsNoiseFigure) {
      issues.push({
        severity: 'error',
        code: 'unsupported-noise',
        targetId: componentId,
        message: `Component "${componentId}" (${definitionType}) does not support noise bandwidth configuration.`,
      });
    } else {
      const check = validateNoiseBandwidthHz(raw.noiseBandwidthHz);
      if (!check.valid || check.value === null) {
        issues.push({
          severity: 'error',
          code: 'invalid-noise',
          targetId: componentId,
          message: `Component "${componentId}" has invalid noise bandwidth: ${check.error ?? 'invalid value.'}`,
        });
      } else {
        result.noiseBandwidthHz = check.value;
      }
    }
  }

  return Object.keys(result).length > 0 ? result : undefined;
}

/**
 * Thoroughly validates a circuit snapshot against the current component registry,
 * parameter constraints, signal-domain compatibility, terminal capacity, and
 * impedance/noise support matrices. Never silently discards unknown components,
 * invalid parameters, or invalid connections.
 */
export function validateCircuitDesignSnapshot(raw: unknown): {
  valid: boolean;
  issues: CircuitDesignValidationIssue[];
  sanitizedSnapshot?: CircuitDesignSnapshot;
} {
  const issues: CircuitDesignValidationIssue[] = [];

  if (!isSafePlainObject(raw)) {
    issues.push({
      severity: 'error',
      code: 'invalid-snapshot',
      message: 'Circuit snapshot must be a valid JSON object.',
    });
    return { valid: false, issues };
  }

  if (!Array.isArray(raw.components) || !Array.isArray(raw.connections)) {
    issues.push({
      severity: 'error',
      code: 'invalid-snapshot',
      message: 'Circuit snapshot must contain "components" and "connections" arrays.',
    });
    return { valid: false, issues };
  }

  if (raw.components.length > MAX_DESIGN_COMPONENTS) {
    issues.push({
      severity: 'error',
      code: 'too-many-components',
      message: `Design exceeds maximum supported component count (${MAX_DESIGN_COMPONENTS}).`,
    });
    return { valid: false, issues };
  }

  if (raw.connections.length > MAX_DESIGN_CONNECTIONS) {
    issues.push({
      severity: 'error',
      code: 'too-many-connections',
      message: `Design exceeds maximum supported connection count (${MAX_DESIGN_CONNECTIONS}).`,
    });
    return { valid: false, issues };
  }

  const seenCompIds = new Set<string>();
  const sanitizedComponents: CircuitDesignComponentSnapshot[] = [];
  const tempInstances: VirtualComponentInstance[] = [];

  for (let i = 0; i < raw.components.length; i += 1) {
    const entry = raw.components[i];
    if (!isSafePlainObject(entry)) {
      issues.push({
        severity: 'error',
        code: 'invalid-component-id',
        message: `Component at index ${i} is not a valid object.`,
      });
      continue;
    }

    const compId = typeof entry.id === 'string' ? entry.id.trim() : '';
    if (!compId || compId.length > 100 || FORBIDDEN_KEYS.has(compId)) {
      issues.push({
        severity: 'error',
        code: 'invalid-component-id',
        message: `Component at index ${i} has an invalid or empty ID.`,
      });
      continue;
    }
    if (seenCompIds.has(compId)) {
      issues.push({
        severity: 'error',
        code: 'duplicate-component-id',
        targetId: compId,
        message: `Duplicate component ID "${compId}" found in design.`,
      });
      continue;
    }
    seenCompIds.add(compId);

    const defType = typeof entry.definitionType === 'string' ? entry.definitionType.trim() : '';
    const def = getComponentDefinition(defType);
    if (!def) {
      issues.push({
        severity: 'error',
        code: 'unknown-component-type',
        targetId: compId,
        message: `Unknown or unsupported component type "${defType || '(missing)'}" on "${compId}".`,
      });
      continue;
    }

    const pos = entry.position;
    if (!isSafePlainObject(pos) || !isFiniteCoord(pos.x) || !isFiniteCoord(pos.y)) {
      issues.push({
        severity: 'error',
        code: 'invalid-geometry',
        targetId: compId,
        message: `Component "${compId}" has invalid position coordinates.`,
      });
      continue;
    }

    let dimensions = { ...def.defaultDimensions };
    if (entry.dimensions !== undefined) {
      if (
        !isSafePlainObject(entry.dimensions) ||
        !isPositiveDimension(entry.dimensions.width) ||
        !isPositiveDimension(entry.dimensions.height)
      ) {
        issues.push({
          severity: 'error',
          code: 'invalid-geometry',
          targetId: compId,
          message: `Component "${compId}" has invalid dimensions.`,
        });
        continue;
      }
      dimensions = { width: entry.dimensions.width, height: entry.dimensions.height };
    }

    if (entry.params !== undefined && !isSafePlainObject(entry.params)) {
      issues.push({
        severity: 'error',
        code: 'invalid-parameter',
        targetId: compId,
        message: `Component "${compId}" params must be an object.`,
      });
      continue;
    }

    const rawParams = (entry.params ?? {}) as Record<string, unknown>;
    const allowedParamIds = new Set(def.parameters.map((p) => p.id));
    for (const paramKey of safeKeys(rawParams)) {
      if (!allowedParamIds.has(paramKey)) {
        issues.push({
          severity: 'error',
          code: 'unknown-parameter',
          targetId: compId,
          message: `Component "${compId}" (${defType}) contains unsupported parameter "${paramKey}".`,
        });
      }
    }

    const sanitizedParams: Record<string, VirtualParameterValue> = buildDefaultParams(def);
    for (const pDef of def.parameters) {
      if (!(pDef.id in rawParams) || rawParams[pDef.id] === undefined) {
        continue;
      }
      const rawVal = rawParams[pDef.id];
      if (
        pDef.type === 'boolean' &&
        typeof rawVal !== 'boolean'
      ) {
        issues.push({
          severity: 'error',
          code: 'invalid-parameter',
          targetId: compId,
          message: `Component "${compId}" parameter "${pDef.label}" must be a boolean.`,
        });
        continue;
      }
      if (
        pDef.type === 'number' &&
        typeof rawVal !== 'number'
      ) {
        issues.push({
          severity: 'error',
          code: 'invalid-parameter',
          targetId: compId,
          message: `Component "${compId}" parameter "${pDef.label}" must be a numeric value.`,
        });
        continue;
      }
      if (
        (pDef.type === 'text' || pDef.type === 'select') &&
        typeof rawVal !== 'string'
      ) {
        issues.push({
          severity: 'error',
          code: 'invalid-parameter',
          targetId: compId,
          message: `Component "${compId}" parameter "${pDef.label}" must be a string.`,
        });
        continue;
      }

      const check = validateParameterValue(pDef, rawVal as VirtualParameterValue);
      if (!check.valid) {
        issues.push({
          severity: 'error',
          code: 'invalid-parameter',
          targetId: compId,
          message: `Component "${compId}" parameter "${pDef.label}": ${check.message ?? 'invalid value.'}`,
        });
        continue;
      }
      sanitizedParams[pDef.id] = rawVal as VirtualParameterValue;
    }

    const impedance = validateImpedanceObject(entry.impedance, defType, compId, issues);
    const noise = validateNoiseObject(entry.noise, defType, compId, issues);

    const displayName =
      typeof entry.displayName === 'string' && sanitizeText(entry.displayName, 80).length > 0
        ? sanitizeText(entry.displayName, 80)
        : def.displayName;

    const compSnap: CircuitDesignComponentSnapshot = {
      id: compId,
      definitionType: defType,
      displayName,
      position: { x: pos.x, y: pos.y },
      dimensions,
      params: sanitizedParams,
      ...(impedance ? { impedance } : {}),
      ...(noise ? { noise } : {}),
    };
    sanitizedComponents.push(compSnap);
    tempInstances.push({
      ...compSnap,
      createdAt: 0,
    });
  }

  // Validate connections sequentially using the existing circuitGraph.validateConnection engine
  const seenConnIds = new Set<string>();
  const sanitizedConnections: CircuitDesignConnectionSnapshot[] = [];
  const tempConnections: VirtualConnection[] = [];

  for (let i = 0; i < raw.connections.length; i += 1) {
    const entry = raw.connections[i];
    if (!isSafePlainObject(entry)) {
      issues.push({
        severity: 'error',
        code: 'invalid-connection-id',
        message: `Connection at index ${i} is not a valid object.`,
      });
      continue;
    }

    const connId = typeof entry.id === 'string' ? entry.id.trim() : '';
    if (!connId || connId.length > 100 || FORBIDDEN_KEYS.has(connId)) {
      issues.push({
        severity: 'error',
        code: 'invalid-connection-id',
        message: `Connection at index ${i} has an invalid or empty ID.`,
      });
      continue;
    }
    if (seenConnIds.has(connId)) {
      issues.push({
        severity: 'error',
        code: 'duplicate-connection-id',
        targetId: connId,
        message: `Duplicate connection ID "${connId}" found in design.`,
      });
      continue;
    }
    seenConnIds.add(connId);

    const sourceComponentId =
      typeof entry.sourceComponentId === 'string' ? entry.sourceComponentId.trim() : '';
    const sourceTerminalId =
      typeof entry.sourceTerminalId === 'string' ? entry.sourceTerminalId.trim() : '';
    const targetComponentId =
      typeof entry.targetComponentId === 'string' ? entry.targetComponentId.trim() : '';
    const targetTerminalId =
      typeof entry.targetTerminalId === 'string' ? entry.targetTerminalId.trim() : '';

    const connCheck = validateConnection(
      { components: tempInstances, connections: tempConnections },
      { sourceComponentId, sourceTerminalId, targetComponentId, targetTerminalId }
    );

    if (!connCheck.valid || !connCheck.resolvedDomain) {
      issues.push({
        severity: 'error',
        code: 'invalid-connection',
        targetId: connId,
        message: `Connection "${connId}": ${connCheck.reason ?? 'invalid connection.'}`,
      });
      continue;
    }

    if (
      entry.signalDomain !== undefined &&
      (!VALID_DOMAINS.has(entry.signalDomain as TerminalSignalDomain) ||
        entry.signalDomain !== connCheck.resolvedDomain)
    ) {
      issues.push({
        severity: 'warning',
        code: 'domain-mismatch-warning',
        targetId: connId,
        message: `Connection "${connId}" domain metadata was updated to "${connCheck.resolvedDomain}" to match terminal definitions.`,
      });
    }

    const label =
      typeof entry.label === 'string' && sanitizeText(entry.label, 80).length > 0
        ? sanitizeText(entry.label, 80)
        : undefined;

    const connSnap: CircuitDesignConnectionSnapshot = {
      id: connId,
      sourceComponentId,
      sourceTerminalId,
      targetComponentId,
      targetTerminalId,
      signalDomain: connCheck.resolvedDomain,
      ...(label !== undefined ? { label } : {}),
    };
    sanitizedConnections.push(connSnap);
    tempConnections.push({
      ...connSnap,
    });
  }

  // Flag unsupported feedback cycles as explicit warning (restorable for editing, blocked by solver)
  if (tempInstances.length > 0 && tempConnections.length > 0) {
    const analysis = analyzeCircuitGraph(tempInstances, tempConnections);
    for (const cycle of analysis.cycles) {
      issues.push({
        severity: 'warning',
        code: 'unsupported-feedback-cycle',
        message: cycle.reason,
      });
    }
  }

  // Workspace settings
  let gridSnapEnabled = true;
  let viewport: VirtualLabViewport | undefined;
  if (raw.workspace !== undefined) {
    if (!isSafePlainObject(raw.workspace)) {
      issues.push({
        severity: 'error',
        code: 'invalid-snapshot',
        message: 'Design workspace settings must be an object.',
      });
    } else {
      if (typeof raw.workspace.gridSnapEnabled === 'boolean') {
        gridSnapEnabled = raw.workspace.gridSnapEnabled;
      }
      if (raw.workspace.viewport !== undefined) {
        const vp = raw.workspace.viewport;
        if (
          isSafePlainObject(vp) &&
          typeof vp.panX === 'number' &&
          Number.isFinite(vp.panX) &&
          typeof vp.panY === 'number' &&
          Number.isFinite(vp.panY) &&
          typeof vp.zoom === 'number' &&
          Number.isFinite(vp.zoom)
        ) {
          viewport = {
            panX: Math.round(vp.panX),
            panY: Math.round(vp.panY),
            zoom: clampZoom(vp.zoom),
          };
        } else {
          issues.push({
            severity: 'error',
            code: 'invalid-snapshot',
            message: 'Design viewport settings contain non-finite coordinates.',
          });
        }
      }
    }
  }

  const hasErrors = issues.some((issue) => issue.severity === 'error');
  if (hasErrors) {
    return { valid: false, issues };
  }

  return {
    valid: true,
    issues,
    sanitizedSnapshot: {
      components: sanitizedComponents,
      connections: sanitizedConnections,
      workspace: {
        gridSnapEnabled,
        ...(viewport ? { viewport } : {}),
      },
    },
  };
}

function validateMetadata(
  raw: unknown,
  actualComponentCount: number,
  actualConnectionCount: number,
  issues: CircuitDesignValidationIssue[]
) {
  if (!isSafePlainObject(raw)) {
    issues.push({
      severity: 'error',
      code: 'invalid-metadata',
      message: 'Design metadata must be a valid object.',
    });
    return null;
  }

  const schemaVersion = raw.schemaVersion;
  if (typeof schemaVersion !== 'number' || !Number.isInteger(schemaVersion)) {
    issues.push({
      severity: 'error',
      code: 'unsupported-schema-version',
      message: 'Design metadata is missing a valid integer schemaVersion.',
    });
    return null;
  }

  if (schemaVersion !== CIRCUIT_DESIGN_SCHEMA_VERSION) {
    issues.push({
      severity: 'error',
      code: 'unsupported-schema-version',
      message: `Unsupported design schema version ${schemaVersion}. Expected version ${CIRCUIT_DESIGN_SCHEMA_VERSION}.`,
    });
    return null;
  }

  const title = typeof raw.title === 'string' ? sanitizeText(raw.title, MAX_DESIGN_TITLE_LENGTH) : '';
  if (!title) {
    issues.push({
      severity: 'error',
      code: 'invalid-metadata',
      message: 'Design title is required and cannot be empty.',
    });
    return null;
  }

  const description =
    typeof raw.description === 'string'
      ? sanitizeText(raw.description, MAX_DESIGN_DESCRIPTION_LENGTH)
      : '';

  const category: CircuitDesignCategory =
    typeof raw.category === 'string' && VALID_CATEGORY_IDS.has(raw.category)
      ? (raw.category as CircuitDesignCategory)
      : 'general';

  const nowIso = new Date().toISOString();
  const createdAt =
    typeof raw.createdAt === 'string' && !Number.isNaN(Date.parse(raw.createdAt))
      ? new Date(raw.createdAt).toISOString()
      : nowIso;
  const updatedAt =
    typeof raw.updatedAt === 'string' && !Number.isNaN(Date.parse(raw.updatedAt))
      ? new Date(raw.updatedAt).toISOString()
      : createdAt;

  const id =
    typeof raw.id === 'string' && raw.id.trim().length > 0 && raw.id.trim().length <= 120
      ? sanitizeText(raw.id, 120)
      : generateUniqueId('design');

  const sourceTemplateId =
    typeof raw.sourceTemplateId === 'string' && raw.sourceTemplateId.trim().length > 0
      ? sanitizeText(raw.sourceTemplateId, 120)
      : undefined;

  return {
    id,
    title,
    description,
    category,
    createdAt,
    updatedAt,
    schemaVersion: CIRCUIT_DESIGN_SCHEMA_VERSION,
    componentCount: actualComponentCount,
    connectionCount: actualConnectionCount,
    ...(sourceTemplateId ? { sourceTemplateId } : {}),
  };
}

/**
 * Validates a full `VirtualLabCircuitDesign` (metadata + schema + snapshot).
 */
export function validateCircuitDesign(raw: unknown): CircuitDesignValidationResult {
  if (!isSafePlainObject(raw)) {
    return {
      valid: false,
      schemaVersion: null,
      issues: [
        {
          severity: 'error',
          code: 'invalid-format',
          message: 'Design entry must be a JSON object with "metadata" and "snapshot" fields.',
        },
      ],
    };
  }

  const rawMeta = isSafePlainObject(raw.metadata) ? raw.metadata : null;
  const detectedVersion =
    rawMeta && typeof rawMeta.schemaVersion === 'number' ? rawMeta.schemaVersion : null;

  const issues: CircuitDesignValidationIssue[] = [];
  const snapResult = validateCircuitDesignSnapshot(raw.snapshot);
  issues.push(...snapResult.issues);

  const meta = validateMetadata(
    raw.metadata,
    snapResult.sanitizedSnapshot?.components.length ?? 0,
    snapResult.sanitizedSnapshot?.connections.length ?? 0,
    issues
  );

  const hasErrors = issues.some((i) => i.severity === 'error');
  if (hasErrors || !meta || !snapResult.sanitizedSnapshot) {
    return { valid: false, schemaVersion: detectedVersion, issues };
  }

  return {
    valid: true,
    schemaVersion: CIRCUIT_DESIGN_SCHEMA_VERSION,
    issues,
    sanitizedDesign: {
      metadata: meta,
      snapshot: snapResult.sanitizedSnapshot,
    },
  };
}

// ── Identifier Remapping for Safe Imports & Templates ────────────────

/**
 * Assigns fresh internal IDs to every component and connection while preserving
 * all valid terminal references and layout geometry.
 */
export function remapSnapshotIdentifiers(
  snapshot: CircuitDesignSnapshot
): CircuitDesignSnapshot {
  const idMap = new Map<string, string>();
  let compSeq = 1;
  const components: CircuitDesignComponentSnapshot[] = snapshot.components.map((c) => {
    const freshId = `${c.definitionType}-${compSeq}`;
    compSeq += 1;
    idMap.set(c.id, freshId);
    return {
      ...c,
      id: freshId,
      position: { x: c.position.x, y: c.position.y },
      dimensions: { width: c.dimensions.width, height: c.dimensions.height },
      params: { ...c.params },
      ...(c.impedance ? { impedance: { ...c.impedance } } : {}),
      ...(c.noise ? { noise: { ...c.noise } } : {}),
    };
  });

  let connSeq = 1;
  const connections: CircuitDesignConnectionSnapshot[] = snapshot.connections.map((conn) => {
    const freshId = `conn-${connSeq}`;
    connSeq += 1;
    return {
      id: freshId,
      sourceComponentId: idMap.get(conn.sourceComponentId) ?? conn.sourceComponentId,
      sourceTerminalId: conn.sourceTerminalId,
      targetComponentId: idMap.get(conn.targetComponentId) ?? conn.targetComponentId,
      targetTerminalId: conn.targetTerminalId,
      signalDomain: conn.signalDomain,
      ...(conn.label !== undefined ? { label: conn.label } : {}),
    };
  });

  return {
    components,
    connections,
    workspace: {
      gridSnapEnabled: Boolean(snapshot.workspace.gridSnapEnabled),
      ...(snapshot.workspace.viewport
        ? {
            viewport: {
              panX: Math.round(snapshot.workspace.viewport.panX),
              panY: Math.round(snapshot.workspace.viewport.panY),
              zoom: clampZoom(snapshot.workspace.viewport.zoom),
            },
          }
        : {}),
    },
  };
}

// ── Export & Import ──────────────────────────────────────────────────

export function buildDesignExportPayload(
  design: VirtualLabCircuitDesign,
  exportedAt: string = new Date().toISOString()
): CircuitDesignExport {
  return {
    format: CIRCUIT_DESIGN_EXPORT_FORMAT,
    schemaVersion: CIRCUIT_DESIGN_SCHEMA_VERSION,
    exportedAt,
    design: {
      metadata: {
        ...design.metadata,
        schemaVersion: CIRCUIT_DESIGN_SCHEMA_VERSION,
        componentCount: design.snapshot.components.length,
        connectionCount: design.snapshot.connections.length,
      },
      snapshot: deepCloneSnapshot(design.snapshot),
    },
  };
}

export function serializeDesignForExport(
  design: VirtualLabCircuitDesign,
  exportedAt?: string
): string {
  return JSON.stringify(buildDesignExportPayload(design, exportedAt), null, 2);
}

export function buildSafeExportFilename(title: string): string {
  const slug = sanitizeText(title, 60)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${slug || 'circuit-design'}.mogedlab.json`;
}

/**
 * Parses and strictly validates an imported JSON circuit-design file.
 * Enforces file size limit, JSON safety, format/schema checks, component/parameter
 * validation, and generates fresh internal IDs so imported files never overwrite
 * or collide with existing saved designs.
 */
export function validateCircuitDesignImport(
  jsonText: string,
  fileSizeBytes?: number
): CircuitDesignValidationResult {
  const byteSize =
    fileSizeBytes ??
    (typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(jsonText).length : jsonText.length);

  if (byteSize > MAX_DESIGN_IMPORT_BYTES) {
    return {
      valid: false,
      schemaVersion: null,
      issues: [
        {
          severity: 'error',
          code: 'file-too-large',
          message: `Import file exceeds the ${Math.round(MAX_DESIGN_IMPORT_BYTES / 1024)} KB safety limit.`,
        },
      ],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      valid: false,
      schemaVersion: null,
      issues: [
        {
          severity: 'error',
          code: 'invalid-json',
          message: 'File is not valid JSON and could not be parsed.',
        },
      ],
    };
  }

  if (!isSafePlainObject(parsed)) {
    return {
      valid: false,
      schemaVersion: null,
      issues: [
        {
          severity: 'error',
          code: 'invalid-format',
          message: 'Expected a MogedLab circuit design JSON object.',
        },
      ],
    };
  }

  // Must match explicit export envelope (or reject unknown format cleanly)
  if (parsed.format !== CIRCUIT_DESIGN_EXPORT_FORMAT) {
    return {
      valid: false,
      schemaVersion: typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : null,
      issues: [
        {
          severity: 'error',
          code: 'invalid-format',
          message: `Unrecognized file format. Expected "${CIRCUIT_DESIGN_EXPORT_FORMAT}".`,
        },
      ],
    };
  }

  if (parsed.schemaVersion !== CIRCUIT_DESIGN_SCHEMA_VERSION) {
    return {
      valid: false,
      schemaVersion: typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : null,
      issues: [
        {
          severity: 'error',
          code: 'unsupported-schema-version',
          message: `Unsupported export schema version ${String(parsed.schemaVersion)}. Expected version ${CIRCUIT_DESIGN_SCHEMA_VERSION}.`,
        },
      ],
    };
  }

  const designValidation = validateCircuitDesign(parsed.design);
  if (!designValidation.valid || !designValidation.sanitizedDesign) {
    return designValidation;
  }

  // Assign fresh design ID + fresh component/connection IDs while preserving topology
  const nowIso = new Date().toISOString();
  const remappedSnapshot = remapSnapshotIdentifiers(designValidation.sanitizedDesign.snapshot);
  const srcMeta = designValidation.sanitizedDesign.metadata;

  return {
    valid: true,
    schemaVersion: CIRCUIT_DESIGN_SCHEMA_VERSION,
    issues: designValidation.issues,
    sanitizedDesign: {
      metadata: {
        id: generateUniqueId('design'),
        title: srcMeta.title,
        description: srcMeta.description,
        category: srcMeta.category,
        createdAt: nowIso,
        updatedAt: nowIso,
        schemaVersion: CIRCUIT_DESIGN_SCHEMA_VERSION,
        componentCount: remappedSnapshot.components.length,
        connectionCount: remappedSnapshot.connections.length,
        ...(srcMeta.sourceTemplateId ? { sourceTemplateId: srcMeta.sourceTemplateId } : {}),
      },
      snapshot: remappedSnapshot,
    },
  };
}

// ── CRUD Operations (Pure & Immutable) ───────────────────────────────

export function createCircuitDesign(params: {
  title: string;
  description?: string;
  category: CircuitDesignCategory;
  snapshot: CircuitDesignSnapshot;
  sourceTemplateId?: string;
  now?: string;
}): DesignStorageResult<VirtualLabCircuitDesign> {
  const cleanTitle = sanitizeText(params.title, MAX_DESIGN_TITLE_LENGTH);
  if (!cleanTitle) {
    return {
      ok: false,
      errorCode: 'validation-failed',
      error: 'Please enter a design title before saving.',
    };
  }

  const check = validateCircuitDesignSnapshot(params.snapshot);
  if (!check.valid || !check.sanitizedSnapshot) {
    return {
      ok: false,
      errorCode: 'validation-failed',
      error: check.issues.find((i) => i.severity === 'error')?.message ?? 'Invalid circuit state.',
    };
  }

  const timestamp = params.now ?? new Date().toISOString();
  const cleanDesc = sanitizeText(params.description ?? '', MAX_DESIGN_DESCRIPTION_LENGTH);

  return {
    ok: true,
    value: {
      metadata: {
        id: generateUniqueId('design'),
        title: cleanTitle,
        description: cleanDesc,
        category: VALID_CATEGORY_IDS.has(params.category) ? params.category : 'general',
        createdAt: timestamp,
        updatedAt: timestamp,
        schemaVersion: CIRCUIT_DESIGN_SCHEMA_VERSION,
        componentCount: check.sanitizedSnapshot.components.length,
        connectionCount: check.sanitizedSnapshot.connections.length,
        ...(params.sourceTemplateId ? { sourceTemplateId: params.sourceTemplateId } : {}),
      },
      snapshot: check.sanitizedSnapshot,
    },
  };
}

export function updateCircuitDesign(
  existing: VirtualLabCircuitDesign,
  params: {
    title?: string;
    description?: string;
    category?: CircuitDesignCategory;
    snapshot?: CircuitDesignSnapshot;
    now?: string;
  }
): DesignStorageResult<VirtualLabCircuitDesign> {
  const cleanTitle =
    params.title !== undefined
      ? sanitizeText(params.title, MAX_DESIGN_TITLE_LENGTH)
      : existing.metadata.title;
  if (!cleanTitle) {
    return {
      ok: false,
      errorCode: 'validation-failed',
      error: 'Design title cannot be empty.',
    };
  }

  const nextSnapshot = params.snapshot ?? existing.snapshot;
  const check = validateCircuitDesignSnapshot(nextSnapshot);
  if (!check.valid || !check.sanitizedSnapshot) {
    return {
      ok: false,
      errorCode: 'validation-failed',
      error: check.issues.find((i) => i.severity === 'error')?.message ?? 'Invalid circuit state.',
    };
  }

  const timestamp = params.now ?? new Date().toISOString();
  const cleanDesc =
    params.description !== undefined
      ? sanitizeText(params.description, MAX_DESIGN_DESCRIPTION_LENGTH)
      : existing.metadata.description;
  const nextCategory =
    params.category && VALID_CATEGORY_IDS.has(params.category)
      ? params.category
      : existing.metadata.category;

  return {
    ok: true,
    value: {
      metadata: {
        ...existing.metadata,
        title: cleanTitle,
        description: cleanDesc,
        category: nextCategory,
        updatedAt: timestamp,
        schemaVersion: CIRCUIT_DESIGN_SCHEMA_VERSION,
        componentCount: check.sanitizedSnapshot.components.length,
        connectionCount: check.sanitizedSnapshot.connections.length,
      },
      snapshot: check.sanitizedSnapshot,
    },
  };
}

export function duplicateCircuitDesign(
  source: VirtualLabCircuitDesign,
  existingDesigns: readonly VirtualLabCircuitDesign[],
  now?: string
): VirtualLabCircuitDesign {
  const existingTitles = new Set(existingDesigns.map((d) => d.metadata.title.toLowerCase()));
  const base = sanitizeText(source.metadata.title, MAX_DESIGN_TITLE_LENGTH - 12);
  let candidateTitle = `${base} (Copy)`;
  let counter = 2;
  while (existingTitles.has(candidateTitle.toLowerCase())) {
    candidateTitle = `${base} (Copy ${counter})`;
    counter += 1;
  }

  const timestamp = now ?? new Date().toISOString();
  const remapped = remapSnapshotIdentifiers(source.snapshot);

  return {
    metadata: {
      id: generateUniqueId('design'),
      title: candidateTitle,
      description: source.metadata.description,
      category: source.metadata.category,
      createdAt: timestamp,
      updatedAt: timestamp,
      schemaVersion: CIRCUIT_DESIGN_SCHEMA_VERSION,
      componentCount: remapped.components.length,
      connectionCount: remapped.connections.length,
      ...(source.metadata.sourceTemplateId
        ? { sourceTemplateId: source.metadata.sourceTemplateId }
        : {}),
    },
    snapshot: remapped,
  };
}

export function ensureUniqueImportedTitle(
  title: string,
  existingDesigns: readonly VirtualLabCircuitDesign[]
): string {
  const used = new Set(existingDesigns.map((d) => d.metadata.title.toLowerCase()));
  const base = sanitizeText(title, MAX_DESIGN_TITLE_LENGTH - 16) || 'Imported Circuit';
  if (!used.has(base.toLowerCase())) return base;
  let candidate = `${base} (Imported)`;
  let idx = 2;
  while (used.has(candidate.toLowerCase())) {
    candidate = `${base} (Imported ${idx})`;
    idx += 1;
  }
  return candidate;
}

export function deleteCircuitDesign(
  designs: readonly VirtualLabCircuitDesign[],
  designId: string
): VirtualLabCircuitDesign[] {
  return designs.filter((d) => d.metadata.id !== designId);
}

// ── Template Instantiation & Workspace Restoration ───────────────────

/**
 * Instantiates a built-in template as a fresh editable copy with unique IDs
 * so editing the workbench never mutates the built-in template definition.
 */
export function instantiateTemplateAsCopy(
  template: CircuitTemplateDefinition
): CircuitDesignSnapshot {
  return remapSnapshotIdentifiers(template.snapshot);
}

function extractNumericSuffix(id: string): number {
  const match = /-(\d+)$/.exec(id);
  return match ? Number.parseInt(match[1], 10) : 0;
}

export interface PreparedWorkspaceRestore {
  components: VirtualComponentInstance[];
  connections: VirtualConnection[];
  gridSnapEnabled: boolean;
  viewport: VirtualLabViewport;
  nextSequence: number;
  nextConnectionSequence: number;
}

/**
 * Converts a validated snapshot into runtime Virtual Lab structures with
 * monotonic sequence numbers guaranteed not to collide with restored IDs.
 */
export function prepareRestoredWorkspace(
  snapshot: CircuitDesignSnapshot
): PreparedWorkspaceRestore {
  const now = Date.now();
  let maxCompSeq = 0;
  const components: VirtualComponentInstance[] = snapshot.components.map((c) => {
    maxCompSeq = Math.max(maxCompSeq, extractNumericSuffix(c.id));
    return {
      id: c.id,
      definitionType: c.definitionType,
      displayName: c.displayName,
      position: { x: c.position.x, y: c.position.y },
      dimensions: { width: c.dimensions.width, height: c.dimensions.height },
      params: { ...c.params },
      ...(c.impedance ? { impedance: { ...c.impedance } } : {}),
      ...(c.noise ? { noise: { ...c.noise } } : {}),
      createdAt: now,
    };
  });

  let maxConnSeq = 0;
  const connections: VirtualConnection[] = snapshot.connections.map((conn) => {
    maxConnSeq = Math.max(maxConnSeq, extractNumericSuffix(conn.id));
    return {
      id: conn.id,
      sourceComponentId: conn.sourceComponentId,
      sourceTerminalId: conn.sourceTerminalId,
      targetComponentId: conn.targetComponentId,
      targetTerminalId: conn.targetTerminalId,
      signalDomain: conn.signalDomain,
      ...(conn.label !== undefined ? { label: conn.label } : {}),
      signalMetadata: {
        domain: conn.signalDomain,
        sourceDomain: conn.signalDomain,
        targetDomain: conn.signalDomain,
        createdAt: now,
      },
    };
  });

  return {
    components,
    connections,
    gridSnapEnabled: snapshot.workspace.gridSnapEnabled,
    viewport: snapshot.workspace.viewport
      ? {
          panX: Math.round(snapshot.workspace.viewport.panX),
          panY: Math.round(snapshot.workspace.viewport.panY),
          zoom: clampZoom(snapshot.workspace.viewport.zoom),
        }
      : { ...DEFAULT_VIEWPORT },
    nextSequence: Math.max(components.length, maxCompSeq) + 1,
    nextConnectionSequence: Math.max(connections.length, maxConnSeq) + 1,
  };
}

// ── Library Search, Filtering & Sorting ──────────────────────────────

export function filterAndSortDesigns(
  designs: readonly VirtualLabCircuitDesign[],
  options: CircuitDesignFilterOptions
): VirtualLabCircuitDesign[] {
  const q = options.query.trim().toLowerCase();
  const filtered = designs.filter((design) => {
    if (options.category !== 'all' && design.metadata.category !== options.category) {
      return false;
    }
    if (!q) return true;
    return (
      design.metadata.title.toLowerCase().includes(q) ||
      design.metadata.description.toLowerCase().includes(q) ||
      design.metadata.category.toLowerCase().includes(q)
    );
  });

  return [...filtered].sort((a, b) => {
    if (options.sortBy === 'alpha') {
      return a.metadata.title.localeCompare(b.metadata.title);
    }
    const timeDiff = Date.parse(b.metadata.updatedAt) - Date.parse(a.metadata.updatedAt);
    if (timeDiff !== 0) return timeDiff;
    return a.metadata.title.localeCompare(b.metadata.title);
  });
}

// ── Browser-Local Persistence (Independent of Guided Experiments) ────

export interface StorageLike {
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

export function createEmptyDesignsStore(): CircuitDesignsStore {
  return {
    version: CIRCUIT_DESIGN_SCHEMA_VERSION,
    designs: [],
  };
}

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number };
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014
  );
}

function tryBackupRawPayload(storage: StorageLike, raw: string): void {
  try {
    storage.setItem(CIRCUIT_DESIGN_STORAGE_BACKUP_KEY, raw);
  } catch {
    // Non-fatal: never block recovery if backup write fails
  }
}

/**
 * Loads saved circuit designs from browser-local storage safely.
 * Preserves unrecognized/malformed payloads in a backup key instead of
 * silently wiping student work.
 */
export function loadDesignsStore(
  storage: StorageLike | null = resolveDefaultStorage()
): DesignStorageResult<CircuitDesignsStore> {
  if (!storage) {
    return {
      ok: false,
      value: createEmptyDesignsStore(),
      errorCode: 'unavailable',
      error: 'Browser storage is unavailable. Saved designs will stay in memory for this session only.',
    };
  }

  let raw: string | null = null;
  try {
    raw = storage.getItem(CIRCUIT_DESIGN_STORAGE_KEY);
  } catch {
    return {
      ok: false,
      value: createEmptyDesignsStore(),
      errorCode: 'unavailable',
      error: 'Could not read saved designs from browser storage.',
    };
  }

  if (!raw) {
    return { ok: true, value: createEmptyDesignsStore() };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    tryBackupRawPayload(storage, raw);
    return {
      ok: false,
      value: createEmptyDesignsStore(),
      errorCode: 'malformed',
      error: 'Stored circuit designs data was corrupted. A backup copy was preserved before resetting the view.',
    };
  }

  if (!isSafePlainObject(parsed) || !Array.isArray(parsed.designs)) {
    tryBackupRawPayload(storage, raw);
    return {
      ok: false,
      value: createEmptyDesignsStore(),
      errorCode: 'malformed',
      error: 'Stored circuit designs format was unrecognized. A backup copy was preserved.',
    };
  }

  if (parsed.version !== CIRCUIT_DESIGN_SCHEMA_VERSION) {
    tryBackupRawPayload(storage, raw);
    return {
      ok: false,
      value: createEmptyDesignsStore(),
      errorCode: 'unsupported-version',
      error: `Stored designs use schema version ${String(parsed.version)}, which differs from version ${CIRCUIT_DESIGN_SCHEMA_VERSION}. Original data was backed up to prevent data loss.`,
    };
  }

  const validDesigns: VirtualLabCircuitDesign[] = [];
  let skippedCount = 0;

  for (const item of parsed.designs) {
    const res = validateCircuitDesign(item);
    if (res.valid && res.sanitizedDesign) {
      validDesigns.push(res.sanitizedDesign);
    } else {
      skippedCount += 1;
    }
  }

  if (skippedCount > 0) {
    tryBackupRawPayload(storage, raw);
  }

  return {
    ok: true,
    value: {
      version: CIRCUIT_DESIGN_SCHEMA_VERSION,
      designs: validDesigns,
    },
    ...(skippedCount > 0
      ? {
          warning: `${skippedCount} stored design${skippedCount === 1 ? '' : 's'} could not be validated and ${skippedCount === 1 ? 'was' : 'were'} skipped (original data backed up).`,
        }
      : {}),
  };
}

/**
 * Persists the designs store to browser-local storage with quota and
 * unavailable-storage error reporting.
 */
export function saveDesignsStore(
  store: CircuitDesignsStore,
  storage: StorageLike | null = resolveDefaultStorage()
): DesignStorageResult<void> {
  if (store.designs.length > MAX_SAVED_DESIGNS) {
    return {
      ok: false,
      errorCode: 'limit-exceeded',
      error: `You have reached the local limit of ${MAX_SAVED_DESIGNS} saved designs. Delete or export old designs first.`,
    };
  }

  if (!storage) {
    return {
      ok: false,
      errorCode: 'unavailable',
      error: 'Browser storage is unavailable. Changes could not be saved locally.',
    };
  }

  try {
    storage.setItem(
      CIRCUIT_DESIGN_STORAGE_KEY,
      JSON.stringify({
        version: CIRCUIT_DESIGN_SCHEMA_VERSION,
        designs: store.designs,
      })
    );
    return { ok: true };
  } catch (err) {
    if (isQuotaError(err)) {
      return {
        ok: false,
        errorCode: 'quota-exceeded',
        error: 'Browser storage quota is full. Export or delete older circuit designs to free space.',
      };
    }
    return {
      ok: false,
      errorCode: 'unavailable',
      error: 'Unable to save circuit designs to browser storage.',
    };
  }
}
