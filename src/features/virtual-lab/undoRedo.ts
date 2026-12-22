import { getComponentDefinition } from '../../content/virtualLab/componentRegistry';
import { analyzeCircuitGraph } from './circuitGraph';
import {
  createInitialVirtualLabState,
  createLabMessage,
  virtualLabReducer,
  type VirtualLabAction,
} from './virtualLabState';
import type {
  VirtualComponentInstance,
  VirtualConnection,
  VirtualLabState,
} from '../../types/virtualLab';

/**
 * Bounded, immutable undo/redo history engine wrapping the existing
 * `virtualLabReducer` without introducing a second circuit-state architecture.
 *
 * Persists only meaningful structural & configuration circuit state inside
 * snapshots; strictly excludes transient UI/runtime state (simulation results,
 * pending connection previews, active selections, selected probe, playback
 * state, notifications/messages, active output tab, and viewport pan/zoom).
 */

export const DEFAULT_HISTORY_LIMIT = 50;
export const DEFAULT_COALESCE_WINDOW_MS = 650;

export type HistoryDirection = 'undo' | 'redo';

export interface HistoryWorkspaceSnapshot {
  readonly components: readonly VirtualComponentInstance[];
  readonly connections: readonly VirtualConnection[];
  readonly gridSnapEnabled: boolean;
  readonly nextSequence: number;
  readonly nextConnectionSequence: number;
}

export interface HistoryEntryMetadata {
  readonly actionType: VirtualLabAction['type'];
  readonly label: string;
  readonly timestamp: number;
  readonly coalesceKey?: string;
}

export interface HistoryEntry {
  readonly snapshot: HistoryWorkspaceSnapshot;
  readonly meta: HistoryEntryMetadata;
}

export interface CircuitHistoryState {
  readonly past: readonly HistoryEntry[];
  readonly present: HistoryWorkspaceSnapshot;
  readonly future: readonly HistoryEntry[];
  readonly maxEntries: number;
}

export type VirtualLabHistoryAction =
  | VirtualLabAction
  | { type: 'UNDO' }
  | { type: 'REDO' };

export interface VirtualLabStateWithHistory {
  readonly workspace: VirtualLabState;
  readonly history: CircuitHistoryState;
}

/**
 * Exact set of reducer actions allowed to create undo/redo history entries.
 *
 * Excluded actions (must never enter history):
 * - SELECT_COMPONENT, SELECT_CONNECTION
 * - START_CONNECTION, CANCEL_CONNECTION
 * - SET_VIEWPORT, RESET_VIEWPORT
 * - SET_OUTPUT_TAB, SET_PROBE_NODE
 * - REQUEST_RUN_SIMULATION, COMMIT_SIMULATION_RESULT, RESET_SIMULATION_RUNTIME
 * - CLEAR_MESSAGES
 */
const UNDOABLE_ACTION_TYPES = new Set<VirtualLabAction['type']>([
  'ADD_COMPONENT',
  'DELETE_COMPONENT',
  'DUPLICATE_COMPONENT',
  'MOVE_COMPONENT',
  'RENAME_COMPONENT',
  'UPDATE_COMPONENT_PARAM',
  'RESET_COMPONENT_PARAMS',
  'UPDATE_COMPONENT_IMPEDANCE',
  'UPDATE_COMPONENT_NOISE',
  'ADD_CONNECTION',
  'DELETE_CONNECTION',
  'TOGGLE_GRID_SNAP',
  'RESET_WORKSPACE',
  'CLEAR_WORKSPACE',
  'RESTORE_CIRCUIT_DESIGN',
]);

export function isUndoableAction(action: VirtualLabAction): boolean {
  return UNDOABLE_ACTION_TYPES.has(action.type);
}

// ── Snapshot Capture, Freezing & Structural Equality ─────────────────

function freezeComponentInstance(comp: VirtualComponentInstance): VirtualComponentInstance {
  const cloned: VirtualComponentInstance = {
    id: comp.id,
    definitionType: comp.definitionType,
    displayName: comp.displayName,
    position: Object.freeze({ x: comp.position.x, y: comp.position.y }),
    dimensions: Object.freeze({ width: comp.dimensions.width, height: comp.dimensions.height }),
    params: Object.freeze({ ...comp.params }),
    ...(comp.impedance ? { impedance: Object.freeze({ ...comp.impedance }) } : {}),
    ...(comp.noise ? { noise: Object.freeze({ ...comp.noise }) } : {}),
    createdAt: comp.createdAt,
  };
  return Object.freeze(cloned);
}

function freezeConnection(conn: VirtualConnection): VirtualConnection {
  const cloned: VirtualConnection = {
    id: conn.id,
    sourceComponentId: conn.sourceComponentId,
    sourceTerminalId: conn.sourceTerminalId,
    targetComponentId: conn.targetComponentId,
    targetTerminalId: conn.targetTerminalId,
    signalDomain: conn.signalDomain,
    ...(conn.label !== undefined ? { label: conn.label } : {}),
    ...(conn.signalMetadata
      ? { signalMetadata: Object.freeze({ ...conn.signalMetadata }) }
      : {}),
    ...(conn.metadata ? { metadata: Object.freeze({ ...conn.metadata }) } : {}),
  };
  return Object.freeze(cloned);
}

/**
 * Captures a deeply frozen circuit snapshot containing only meaningful
 * persistent workspace state. Excludes transient runtime/UI fields.
 */
export function captureHistorySnapshot(state: VirtualLabState): HistoryWorkspaceSnapshot {
  return Object.freeze({
    components: Object.freeze(state.components.map(freezeComponentInstance)),
    connections: Object.freeze(state.connections.map(freezeConnection)),
    gridSnapEnabled: state.gridSnapEnabled,
    nextSequence: state.nextSequence,
    nextConnectionSequence: state.nextConnectionSequence,
  });
}

function shallowRecordEqual(
  a: Record<string, unknown> | undefined,
  b: Record<string, unknown> | undefined
): boolean {
  if (a === b) return true;
  const keysA = a ? Object.keys(a).filter((k) => a[k] !== undefined) : [];
  const keysB = b ? Object.keys(b).filter((k) => b[k] !== undefined) : [];
  if (keysA.length !== keysB.length) return false;
  for (const k of keysA) {
    if ((a as Record<string, unknown>)[k] !== (b as Record<string, unknown>)[k]) {
      return false;
    }
  }
  return true;
}

/**
 * Compares two history snapshots structurally to suppress no-op entries.
 * Ignores sequence counters and timestamps so only real circuit edits match false.
 */
export function areHistorySnapshotsEqual(
  a: HistoryWorkspaceSnapshot,
  b: HistoryWorkspaceSnapshot
): boolean {
  if (a === b) return true;
  if (a.gridSnapEnabled !== b.gridSnapEnabled) return false;
  if (a.components.length !== b.components.length) return false;
  if (a.connections.length !== b.connections.length) return false;

  for (let i = 0; i < a.components.length; i += 1) {
    const ca = a.components[i];
    const cb = b.components[i];
    if (
      ca.id !== cb.id ||
      ca.definitionType !== cb.definitionType ||
      ca.displayName !== cb.displayName ||
      ca.position.x !== cb.position.x ||
      ca.position.y !== cb.position.y ||
      ca.dimensions.width !== cb.dimensions.width ||
      ca.dimensions.height !== cb.dimensions.height ||
      !shallowRecordEqual(ca.params, cb.params) ||
      !shallowRecordEqual(
        ca.impedance as Record<string, unknown> | undefined,
        cb.impedance as Record<string, unknown> | undefined
      ) ||
      !shallowRecordEqual(
        ca.noise as Record<string, unknown> | undefined,
        cb.noise as Record<string, unknown> | undefined
      )
    ) {
      return false;
    }
  }

  for (let i = 0; i < a.connections.length; i += 1) {
    const wa = a.connections[i];
    const wb = b.connections[i];
    if (
      wa.id !== wb.id ||
      wa.sourceComponentId !== wb.sourceComponentId ||
      wa.sourceTerminalId !== wb.sourceTerminalId ||
      wa.targetComponentId !== wb.targetComponentId ||
      wa.targetTerminalId !== wb.targetTerminalId ||
      wa.signalDomain !== wb.signalDomain ||
      wa.label !== wb.label
    ) {
      return false;
    }
  }

  return true;
}

// ── Human-Readable Metadata & Coalescing ─────────────────────────────

export function describeHistoryAction(
  prevState: VirtualLabState,
  nextState: VirtualLabState,
  action: VirtualLabAction,
  timestamp: number = Date.now()
): HistoryEntryMetadata {
  const findCompName = (id: string, list: readonly VirtualComponentInstance[] = prevState.components) =>
    list.find((c) => c.id === id)?.displayName ?? 'component';

  switch (action.type) {
    case 'ADD_COMPONENT': {
      const added = nextState.components[nextState.components.length - 1];
      const def = getComponentDefinition(action.definitionType);
      return {
        actionType: action.type,
        label: `Add ${added?.displayName ?? def?.displayName ?? 'component'}`,
        timestamp,
      };
    }
    case 'DELETE_COMPONENT':
      return {
        actionType: action.type,
        label: `Delete ${findCompName(action.componentId)}`,
        timestamp,
      };
    case 'DUPLICATE_COMPONENT':
      return {
        actionType: action.type,
        label: `Duplicate ${findCompName(action.componentId)}`,
        timestamp,
      };
    case 'MOVE_COMPONENT':
      return {
        actionType: action.type,
        label: `Move ${findCompName(action.componentId)}`,
        timestamp,
        coalesceKey: `move:${action.componentId}`,
      };
    case 'RENAME_COMPONENT':
      return {
        actionType: action.type,
        label: `Rename ${findCompName(action.componentId)}`,
        timestamp,
        coalesceKey: `rename:${action.componentId}`,
      };
    case 'UPDATE_COMPONENT_PARAM':
      return {
        actionType: action.type,
        label: `Change ${action.paramId} on ${findCompName(action.componentId)}`,
        timestamp,
        coalesceKey: `param:${action.componentId}:${action.paramId}`,
      };
    case 'RESET_COMPONENT_PARAMS':
      return {
        actionType: action.type,
        label: `Reset ${findCompName(action.componentId)}`,
        timestamp,
      };
    case 'UPDATE_COMPONENT_IMPEDANCE':
      return {
        actionType: action.type,
        label: `Update impedance on ${findCompName(action.componentId)}`,
        timestamp,
        coalesceKey: `impedance:${action.componentId}`,
      };
    case 'UPDATE_COMPONENT_NOISE':
      return {
        actionType: action.type,
        label: `Update noise config on ${findCompName(action.componentId)}`,
        timestamp,
        coalesceKey: `noise:${action.componentId}`,
      };
    case 'ADD_CONNECTION':
      return {
        actionType: action.type,
        label: 'Connect wire',
        timestamp,
      };
    case 'DELETE_CONNECTION':
      return {
        actionType: action.type,
        label: 'Delete wire',
        timestamp,
      };
    case 'TOGGLE_GRID_SNAP':
      return {
        actionType: action.type,
        label: nextState.gridSnapEnabled ? 'Enable grid snap' : 'Disable grid snap',
        timestamp,
      };
    case 'RESET_WORKSPACE':
      return {
        actionType: action.type,
        label: 'Reset workspace parameters',
        timestamp,
      };
    case 'CLEAR_WORKSPACE':
      return {
        actionType: action.type,
        label: 'Clear circuit',
        timestamp,
      };
    case 'RESTORE_CIRCUIT_DESIGN':
      return {
        actionType: action.type,
        label: `Load "${action.title}"`,
        timestamp,
      };
    default:
      return {
        actionType: action.type,
        label: 'Edit circuit',
        timestamp,
      };
  }
}

// ── History Stack Operations ─────────────────────────────────────────

export function createInitialHistoryState(
  state: VirtualLabState,
  maxEntries: number = DEFAULT_HISTORY_LIMIT
): CircuitHistoryState {
  const safeLimit = Math.max(1, Math.floor(maxEntries));
  return {
    past: [],
    present: captureHistorySnapshot(state),
    future: [],
    maxEntries: safeLimit,
  };
}

export function createInitialStateWithHistory(
  initialWorkspace: VirtualLabState = createInitialVirtualLabState(),
  maxEntries: number = DEFAULT_HISTORY_LIMIT
): VirtualLabStateWithHistory {
  return {
    workspace: initialWorkspace,
    history: createInitialHistoryState(initialWorkspace, maxEntries),
  };
}

export function canUndo(history: CircuitHistoryState): boolean {
  return history.past.length > 0;
}

export function canRedo(history: CircuitHistoryState): boolean {
  return history.future.length > 0;
}

export function getUndoLabel(history: CircuitHistoryState): string | null {
  if (history.past.length === 0) return null;
  return history.past[history.past.length - 1].meta.label;
}

export function getRedoLabel(history: CircuitHistoryState): string | null {
  if (history.future.length === 0) return null;
  return history.future[0].meta.label;
}

/**
 * Commits a new meaningful snapshot onto the bounded history stack.
 * - Skips no-op changes.
 * - Clears obsolete redo branch (`future`).
 * - Optionally coalesces rapid sequential edits with the same `coalesceKey`
 *   (e.g., dragging a component or scrubbing a parameter slider).
 * - Evicts the oldest entry when exceeding `maxEntries`.
 */
export function pushHistoryEntry(
  history: CircuitHistoryState,
  nextSnapshot: HistoryWorkspaceSnapshot,
  meta: HistoryEntryMetadata,
  coalesceWindowMs: number = DEFAULT_COALESCE_WINDOW_MS
): CircuitHistoryState {
  if (areHistorySnapshotsEqual(history.present, nextSnapshot)) {
    return history;
  }

  const lastEntry = history.past[history.past.length - 1];
  const shouldCoalesce =
    Boolean(meta.coalesceKey) &&
    lastEntry !== undefined &&
    lastEntry.meta.coalesceKey === meta.coalesceKey &&
    coalesceWindowMs > 0 &&
    meta.timestamp - lastEntry.meta.timestamp <= coalesceWindowMs;

  if (shouldCoalesce) {
    // Keep the original pre-gesture snapshot so one Undo reverts the entire drag/sweep
    const updatedPast = history.past.slice(0, -1);
    updatedPast.push({
      snapshot: lastEntry.snapshot,
      meta,
    });
    return {
      past: updatedPast,
      present: nextSnapshot,
      future: [],
      maxEntries: history.maxEntries,
    };
  }

  const nextPast = [...history.past, { snapshot: history.present, meta }];
  const boundedPast =
    nextPast.length > history.maxEntries
      ? nextPast.slice(nextPast.length - history.maxEntries)
      : nextPast;

  return {
    past: boundedPast,
    present: nextSnapshot,
    future: [],
    maxEntries: history.maxEntries,
  };
}

export function stepUndo(history: CircuitHistoryState): {
  history: CircuitHistoryState;
  restoredSnapshot: HistoryWorkspaceSnapshot;
  meta: HistoryEntryMetadata;
} | null {
  if (history.past.length === 0) return null;
  const previousEntry = history.past[history.past.length - 1];
  const nextPast = history.past.slice(0, -1);
  const nextFuture: HistoryEntry[] = [
    { snapshot: history.present, meta: previousEntry.meta },
    ...history.future,
  ];
  const boundedFuture =
    nextFuture.length > history.maxEntries
      ? nextFuture.slice(0, history.maxEntries)
      : nextFuture;

  return {
    history: {
      past: nextPast,
      present: previousEntry.snapshot,
      future: boundedFuture,
      maxEntries: history.maxEntries,
    },
    restoredSnapshot: previousEntry.snapshot,
    meta: previousEntry.meta,
  };
}

export function stepRedo(history: CircuitHistoryState): {
  history: CircuitHistoryState;
  restoredSnapshot: HistoryWorkspaceSnapshot;
  meta: HistoryEntryMetadata;
} | null {
  if (history.future.length === 0) return null;
  const nextEntry = history.future[0];
  const nextFuture = history.future.slice(1);
  const nextPast: HistoryEntry[] = [
    ...history.past,
    { snapshot: history.present, meta: nextEntry.meta },
  ];
  const boundedPast =
    nextPast.length > history.maxEntries
      ? nextPast.slice(nextPast.length - history.maxEntries)
      : nextPast;

  return {
    history: {
      past: boundedPast,
      present: nextEntry.snapshot,
      future: nextFuture,
      maxEntries: history.maxEntries,
    },
    restoredSnapshot: nextEntry.snapshot,
    meta: nextEntry.meta,
  };
}

// ── Snapshot Application & Consistency ───────────────────────────────

function cloneComponentsForWorkspace(
  components: readonly VirtualComponentInstance[]
): VirtualComponentInstance[] {
  return components.map((c) => ({
    ...c,
    position: { x: c.position.x, y: c.position.y },
    dimensions: { width: c.dimensions.width, height: c.dimensions.height },
    params: { ...c.params },
    ...(c.impedance ? { impedance: { ...c.impedance } } : {}),
    ...(c.noise ? { noise: { ...c.noise } } : {}),
  }));
}

function cloneConnectionsForWorkspace(
  connections: readonly VirtualConnection[]
): VirtualConnection[] {
  return connections.map((conn) => ({
    ...conn,
    ...(conn.signalMetadata ? { signalMetadata: { ...conn.signalMetadata } } : {}),
    ...(conn.metadata ? { metadata: { ...conn.metadata } } : {}),
  }));
}

/**
 * Applies a restored history snapshot onto live VirtualLabState while:
 * - Clearing stale simulation outputs and playback run state.
 * - Clearing transient selections, pending wires, and probe node.
 * - Preserving monotonic sequence counters so new placements never collide.
 * - Recalculating graph validity for diagnostic feedback.
 */
export function applyHistorySnapshotToWorkspace(
  currentState: VirtualLabState,
  snapshot: HistoryWorkspaceSnapshot,
  direction: HistoryDirection,
  label: string
): VirtualLabState {
  const components = cloneComponentsForWorkspace(snapshot.components);
  const connections = cloneConnectionsForWorkspace(snapshot.connections);
  const analysis = analyzeCircuitGraph(components, connections);

  const nextSequence = Math.max(currentState.nextSequence, snapshot.nextSequence);
  const nextConnectionSequence = Math.max(
    currentState.nextConnectionSequence,
    snapshot.nextConnectionSequence
  );

  const prefix = direction === 'undo' ? 'Undid' : 'Redid';
  const entry = createLabMessage(
    `msg-${direction}-${nextSequence}-${Date.now()}`,
    analysis.cycles.length > 0 ? 'warning' : 'info',
    `${prefix}: ${label}`,
    `Circuit updated (${components.length} block${components.length === 1 ? '' : 's'}, ${connections.length} wire${connections.length === 1 ? '' : 's'}). Simulation cleared for fresh run.`
  );

  return {
    ...currentState,
    components,
    connections,
    gridSnapEnabled: snapshot.gridSnapEnabled,
    selectedComponentId: null,
    selectedConnectionId: null,
    pendingConnection: null,
    selectedProbeNodeId: null,
    runState: 'idle',
    simulationResult: null,
    nextSequence: nextSequence + 1,
    nextConnectionSequence,
    messages: [entry, ...currentState.messages].slice(0, 40),
  };
}

/**
 * Top-level reducer wrapper that delegates circuit operations directly to
 * `virtualLabReducer` while recording bounded, immutable undo/redo history.
 */
export function virtualLabHistoryReducer(
  state: VirtualLabStateWithHistory,
  action: VirtualLabHistoryAction,
  options?: { now?: number; coalesceWindowMs?: number }
): VirtualLabStateWithHistory {
  if (action.type === 'UNDO') {
    const stepped = stepUndo(state.history);
    if (!stepped) return state;
    return {
      workspace: applyHistorySnapshotToWorkspace(
        state.workspace,
        stepped.restoredSnapshot,
        'undo',
        stepped.meta.label
      ),
      history: stepped.history,
    };
  }

  if (action.type === 'REDO') {
    const stepped = stepRedo(state.history);
    if (!stepped) return state;
    return {
      workspace: applyHistorySnapshotToWorkspace(
        state.workspace,
        stepped.restoredSnapshot,
        'redo',
        stepped.meta.label
      ),
      history: stepped.history,
    };
  }

  const nextWorkspace = virtualLabReducer(state.workspace, action);
  if (nextWorkspace === state.workspace) {
    return state;
  }

  if (!isUndoableAction(action)) {
    return {
      workspace: nextWorkspace,
      history: state.history,
    };
  }

  const nextSnapshot = captureHistorySnapshot(nextWorkspace);
  const meta = describeHistoryAction(state.workspace, nextWorkspace, action, options?.now);
  const nextHistory = pushHistoryEntry(
    state.history,
    nextSnapshot,
    meta,
    options?.coalesceWindowMs
  );

  return {
    workspace: nextWorkspace,
    history: nextHistory,
  };
}

// ── Keyboard Shortcut Helpers (Input-Field Safe) ─────────────────────

export interface KeyboardEventLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  target?: EventTarget | null;
}

/**
 * Detects whether a keyboard event originates from a text-editing control or
 * modal dialog where browser-native text undo/redo must remain uninterrupted.
 */
export function isEditableKeyboardTarget(target: EventTarget | null | undefined): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as {
    tagName?: string;
    isContentEditable?: boolean;
    getAttribute?: (name: string) => string | null;
    closest?: (selector: string) => unknown;
  };

  if (el.isContentEditable) return true;
  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (typeof el.getAttribute === 'function') {
    const contentEditable = el.getAttribute('contenteditable');
    if (contentEditable === '' || contentEditable === 'true' || contentEditable === 'plaintext-only') {
      return true;
    }
    const role = el.getAttribute('role');
    if (role === 'textbox' || role === 'searchbox' || role === 'combobox') return true;
  }
  if (typeof el.closest === 'function') {
    if (el.closest('[contenteditable="true"], [role="dialog"], [role="alertdialog"]')) {
      return true;
    }
  }
  return false;
}

/**
 * Resolves standard Undo/Redo keyboard shortcuts safely:
 * - Ctrl+Z / Cmd+Z → 'undo'
 * - Ctrl+Y / Cmd+Y → 'redo'
 * - Ctrl+Shift+Z / Cmd+Shift+Z → 'redo'
 */
export function resolveHistoryShortcut(event: KeyboardEventLike): HistoryDirection | null {
  if (isEditableKeyboardTarget(event.target)) return null;
  if (event.altKey) return null;

  const hasModifier = event.ctrlKey || event.metaKey;
  if (!hasModifier) return null;

  const key = event.key.toLowerCase();
  if (key === 'z') {
    return event.shiftKey ? 'redo' : 'undo';
  }
  if (key === 'y' && !event.shiftKey) {
    return 'redo';
  }
  return null;
}
