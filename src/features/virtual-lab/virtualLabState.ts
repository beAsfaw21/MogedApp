import {
  buildDefaultParams,
  getComponentDefinition,
} from '../../content/virtualLab/componentRegistry';
import {
  analyzeCircuitGraph,
  validateConnection,
  type CandidateConnection,
} from './circuitGraph';
import { runCircuitSimulation } from './numericalEngine';
import type {
  ConnectionValidationResult,
  PendingConnectionDraft,
  VirtualComponentInstance,
  VirtualComponentPosition,
  VirtualConnection,
  VirtualLabMessage,
  VirtualLabMessageSeverity,
  VirtualLabOutputTab,
  VirtualLabState,
  VirtualLabViewport,
  VirtualParameterValue,
} from '../../types/virtualLab';
import type { ComponentImpedanceConfig } from '../../types/virtualLabImpedance';
import type { ComponentNoiseConfig } from '../../types/virtualLabNoise';
import type { VirtualLabSimulationResult } from '../../types/virtualLabSimulation';

export const WORKBENCH_GRID_SIZE = 24;
export const WORKBENCH_MIN_ZOOM = 0.4;
export const WORKBENCH_MAX_ZOOM = 2.0;
export const WORKBENCH_ZOOM_STEP = 0.15;

export const DEFAULT_VIEWPORT: VirtualLabViewport = {
  panX: 0,
  panY: 0,
  zoom: 1,
};

function formatClockTime(date: Date = new Date()): string {
  return date.toTimeString().slice(0, 8);
}

export function createLabMessage(
  id: string,
  severity: VirtualLabMessageSeverity,
  title: string,
  detail: string,
  timestamp: string = formatClockTime()
): VirtualLabMessage {
  return { id, severity, title, detail, timestamp };
}

export function createInitialVirtualLabState(): VirtualLabState {
  return {
    components: [],
    connections: [],
    selectedComponentId: null,
    selectedConnectionId: null,
    pendingConnection: null,
    viewport: { ...DEFAULT_VIEWPORT },
    runState: 'idle',
    activeOutputTab: 'time-domain',
    messages: [
      createLabMessage(
        'msg-init',
        'info',
        'Virtual Lab simulation engine ready',
        'Place and wire analog components, then press Run to execute numerical signal propagation, FFT spectrum analysis, and measurements.'
      ),
    ],
    gridSnapEnabled: true,
    nextSequence: 1,
    nextConnectionSequence: 1,
    simulationResult: null,
    selectedProbeNodeId: null,
  };
}

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.min(WORKBENCH_MAX_ZOOM, Math.max(WORKBENCH_MIN_ZOOM, Number(zoom.toFixed(3))));
}

export function snapToGrid(value: number, gridSize: number = WORKBENCH_GRID_SIZE): number {
  const snapped = Math.round(value / gridSize) * gridSize;
  return snapped === 0 ? 0 : snapped;
}

export function snapPositionToGrid(
  position: VirtualComponentPosition,
  enabled: boolean,
  gridSize: number = WORKBENCH_GRID_SIZE
): VirtualComponentPosition {
  if (!enabled) {
    const x = Math.round(position.x);
    const y = Math.round(position.y);
    return { x: x === 0 ? 0 : x, y: y === 0 ? 0 : y };
  }
  return {
    x: snapToGrid(position.x, gridSize),
    y: snapToGrid(position.y, gridSize),
  };
}

/**
 * Converts a point in workbench viewport screen pixels (relative to canvas top-left)
 * into world coordinates where (0, 0) is the workbench origin at zoom = 1, pan = (0, 0).
 */
export function screenToWorld(
  screenX: number,
  screenY: number,
  viewport: VirtualLabViewport,
  canvasWidth: number,
  canvasHeight: number
): VirtualComponentPosition {
  const originX = canvasWidth / 2 + viewport.panX;
  const originY = canvasHeight / 2 + viewport.panY;
  return {
    x: (screenX - originX) / viewport.zoom,
    y: (screenY - originY) / viewport.zoom,
  };
}

/**
 * Converts world coordinates into viewport screen pixels (relative to canvas top-left).
 */
export function worldToScreen(
  worldX: number,
  worldY: number,
  viewport: VirtualLabViewport,
  canvasWidth: number,
  canvasHeight: number
): VirtualComponentPosition {
  const originX = canvasWidth / 2 + viewport.panX;
  const originY = canvasHeight / 2 + viewport.panY;
  return {
    x: originX + worldX * viewport.zoom,
    y: originY + worldY * viewport.zoom,
  };
}

/**
 * Zooms smoothly around a specific screen anchor point (e.g. cursor position)
 * so the world coordinate underneath the anchor stays stationary.
 */
export function computeZoomAtPoint(
  viewport: VirtualLabViewport,
  nextZoomRaw: number,
  anchorScreenX: number,
  anchorScreenY: number,
  canvasWidth: number,
  canvasHeight: number
): VirtualLabViewport {
  const nextZoom = clampZoom(nextZoomRaw);
  if (Math.abs(nextZoom - viewport.zoom) < 1e-6) {
    return viewport;
  }
  const worldAtAnchor = screenToWorld(
    anchorScreenX,
    anchorScreenY,
    viewport,
    canvasWidth,
    canvasHeight
  );
  return {
    zoom: nextZoom,
    panX: Math.round(anchorScreenX - canvasWidth / 2 - worldAtAnchor.x * nextZoom),
    panY: Math.round(anchorScreenY - canvasHeight / 2 - worldAtAnchor.y * nextZoom),
  };
}

/**
 * Computes a viewport framing all placed components with comfortable margin.
 */
export function computeFitViewport(
  components: readonly VirtualComponentInstance[],
  canvasWidth: number,
  canvasHeight: number,
  padding = 64
): VirtualLabViewport {
  if (components.length === 0 || canvasWidth <= 0 || canvasHeight <= 0) {
    return { ...DEFAULT_VIEWPORT };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const comp of components) {
    minX = Math.min(minX, comp.position.x);
    minY = Math.min(minY, comp.position.y);
    maxX = Math.max(maxX, comp.position.x + comp.dimensions.width);
    maxY = Math.max(maxY, comp.position.y + comp.dimensions.height);
  }

  const contentW = Math.max(1, maxX - minX);
  const contentH = Math.max(1, maxY - minY);
  const availW = Math.max(120, canvasWidth - padding * 2);
  const availH = Math.max(120, canvasHeight - padding * 2);

  const zoom = clampZoom(Math.min(1.15, availW / contentW, availH / contentH));
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  return {
    zoom,
    panX: Math.round(-centerX * zoom),
    panY: Math.round(-centerY * zoom),
  };
}

/**
 * Picks a predictable, non-overlapping world position when a component is
 * placed via library click/tap rather than dropped at explicit coordinates.
 * Defaults near the provided anchorCenter (e.g. current viewport center).
 */
export function findNextPlacementPosition(
  existing: readonly VirtualComponentInstance[],
  width: number,
  height: number,
  gridSnapEnabled: boolean,
  anchorCenter: VirtualComponentPosition = { x: 0, y: 0 }
): VirtualComponentPosition {
  const baseX = anchorCenter.x - width / 2;
  const baseY = anchorCenter.y - height / 2;

  if (existing.length === 0) {
    return snapPositionToGrid({ x: baseX, y: baseY }, gridSnapEnabled);
  }

  const stepX = WORKBENCH_GRID_SIZE * 2;
  const stepY = WORKBENCH_GRID_SIZE * 2;

  for (let i = 0; i < 16; i++) {
    const ringX = (i % 4) - 1;
    const ringY = Math.floor(i / 4) - 1;
    const candidate = snapPositionToGrid(
      {
        x: baseX + ringX * (width + 32) + (ringY % 2) * stepX,
        y: baseY + ringY * (height + 28),
      },
      gridSnapEnabled
    );
    const collides = existing.some(
      (c) =>
        Math.abs(c.position.x - candidate.x) < 40 &&
        Math.abs(c.position.y - candidate.y) < 32
    );
    if (!collides) return candidate;
  }

  return snapPositionToGrid(
    {
      x: baseX + ((existing.length % 5) - 2) * stepX,
      y: baseY + ((existing.length % 3) - 1) * stepY,
    },
    gridSnapEnabled
  );
}

/**
 * Generates a unique human-readable label for a new instance without
 * duplicating existing labels after deletions.
 */
export function nextUniqueDisplayName(
  existing: readonly VirtualComponentInstance[],
  baseName: string
): string {
  const used = new Set(existing.map((c) => c.displayName));
  if (!used.has(baseName)) return baseName;
  let index = 2;
  while (used.has(`${baseName} ${index}`)) {
    index += 1;
  }
  return `${baseName} ${index}`;
}

/**
 * Structural validator delegating to the reusable circuit connection engine.
 */
export function validateCandidateConnection(
  state: Pick<VirtualLabState, 'components' | 'connections'>,
  candidate: CandidateConnection
): ConnectionValidationResult {
  return validateConnection(state, candidate);
}

function appendMessage(
  messages: VirtualLabMessage[],
  severity: VirtualLabMessageSeverity,
  title: string,
  detail: string,
  seq: number
): VirtualLabMessage[] {
  const entry = createLabMessage(`msg-${seq}-${Date.now()}`, severity, title, detail);
  // Keep latest 40 messages for crisp memory usage
  return [entry, ...messages].slice(0, 40);
}

export type VirtualLabAction =
  | {
      type: 'ADD_COMPONENT';
      definitionType: string;
      position?: VirtualComponentPosition;
      anchorCenter?: VirtualComponentPosition;
    }
  | {
      type: 'SELECT_COMPONENT';
      componentId: string | null;
    }
  | {
      type: 'START_CONNECTION';
      draft: PendingConnectionDraft;
    }
  | {
      type: 'CANCEL_CONNECTION';
    }
  | {
      type: 'ADD_CONNECTION';
      connection: CandidateConnection;
    }
  | {
      type: 'SELECT_CONNECTION';
      connectionId: string | null;
    }
  | {
      type: 'DELETE_CONNECTION';
      connectionId: string;
    }
  | {
      type: 'MOVE_COMPONENT';
      componentId: string;
      position: VirtualComponentPosition;
      snap?: boolean;
    }
  | {
      type: 'UPDATE_COMPONENT_PARAM';
      componentId: string;
      paramId: string;
      value: VirtualParameterValue;
    }
  | {
      type: 'UPDATE_COMPONENT_IMPEDANCE';
      componentId: string;
      impedance: ComponentImpedanceConfig;
    }
  | {
      type: 'UPDATE_COMPONENT_NOISE';
      componentId: string;
      noise: ComponentNoiseConfig;
    }
  | {
      type: 'RESET_COMPONENT_PARAMS';
      componentId: string;
    }
  | {
      type: 'RENAME_COMPONENT';
      componentId: string;
      displayName: string;
    }
  | {
      type: 'DUPLICATE_COMPONENT';
      componentId: string;
    }
  | {
      type: 'DELETE_COMPONENT';
      componentId: string;
    }
  | {
      type: 'SET_VIEWPORT';
      viewport: Partial<VirtualLabViewport>;
    }
  | {
      type: 'RESET_VIEWPORT';
    }
  | {
      type: 'TOGGLE_GRID_SNAP';
    }
  | {
      type: 'SET_OUTPUT_TAB';
      tab: VirtualLabOutputTab;
    }
  | {
      type: 'SET_PROBE_NODE';
      nodeId: string | null;
    }
  | {
      type: 'REQUEST_RUN_SIMULATION';
    }
  | {
      type: 'COMMIT_SIMULATION_RESULT';
      result: VirtualLabSimulationResult;
      switchToMessagesOnError?: boolean;
    }
  | {
      type: 'RESET_SIMULATION_RUNTIME';
    }
  | {
      type: 'RESET_WORKSPACE';
    }
  | {
      type: 'CLEAR_WORKSPACE';
    }
  | {
      type: 'CLEAR_MESSAGES';
    }
  | {
      type: 'RESTORE_CIRCUIT_DESIGN';
      title: string;
      sourceLabel?: string;
      components: VirtualComponentInstance[];
      connections: VirtualConnection[];
      gridSnapEnabled: boolean;
      viewport?: VirtualLabViewport;
      nextSequence: number;
      nextConnectionSequence: number;
    };

export function virtualLabReducer(
  state: VirtualLabState,
  action: VirtualLabAction
): VirtualLabState {
  switch (action.type) {
    case 'ADD_COMPONENT': {
      const def = getComponentDefinition(action.definitionType);
      if (!def) return state;

      const seq = state.nextSequence;
      const label = nextUniqueDisplayName(state.components, def.displayName);

      const position = action.position
        ? snapPositionToGrid(action.position, state.gridSnapEnabled)
        : findNextPlacementPosition(
            state.components,
            def.defaultDimensions.width,
            def.defaultDimensions.height,
            state.gridSnapEnabled,
            action.anchorCenter
          );

      const instance: VirtualComponentInstance = {
        id: `${def.type}-${seq}`,
        definitionType: def.type,
        displayName: label,
        position,
        dimensions: { ...def.defaultDimensions },
        params: buildDefaultParams(def),
        createdAt: Date.now(),
      };

      return {
        ...state,
        components: [...state.components, instance],
        selectedComponentId: instance.id,
        selectedConnectionId: null,
        pendingConnection: null,
        simulationResult: null,
        selectedProbeNodeId: null,
        nextSequence: seq + 1,
        messages: appendMessage(
          state.messages,
          'info',
          `Placed ${instance.displayName}`,
          `Added at (${position.x}, ${position.y}) world coordinates.`,
          seq
        ),
      };
    }

    case 'SELECT_COMPONENT': {
      if (
        state.selectedComponentId === action.componentId &&
        state.selectedConnectionId === null
      ) {
        return state;
      }
      if (
        action.componentId !== null &&
        !state.components.some((c) => c.id === action.componentId)
      ) {
        return state;
      }
      return {
        ...state,
        selectedComponentId: action.componentId,
        selectedConnectionId: null,
      };
    }

    case 'START_CONNECTION': {
      const comp = state.components.find(
        (c) => c.id === action.draft.sourceComponentId
      );
      if (!comp) return state;
      const def = getComponentDefinition(comp.definitionType);
      const term = def?.terminals.find((t) => t.id === action.draft.sourceTerminalId);
      if (!term) return state;

      if (term.direction !== 'output') {
        const seq = state.nextSequence;
        return {
          ...state,
          pendingConnection: null,
          nextSequence: seq + 1,
          messages: appendMessage(
            state.messages,
            'warning',
            'Start from an output terminal',
            `${comp.displayName} (${term.name}) is an input terminal. Select an output terminal first to begin wiring.`,
            seq
          ),
        };
      }

      return {
        ...state,
        pendingConnection: { ...action.draft },
        selectedConnectionId: null,
      };
    }

    case 'CANCEL_CONNECTION': {
      if (!state.pendingConnection) return state;
      return {
        ...state,
        pendingConnection: null,
      };
    }

    case 'ADD_CONNECTION': {
      const seq = state.nextSequence;
      const validation = validateConnection(state, action.connection);
      if (!validation.valid || !validation.resolvedDomain) {
        return {
          ...state,
          pendingConnection: null,
          nextSequence: seq + 1,
          messages: appendMessage(
            state.messages,
            'warning',
            'Connection rejected',
            validation.reason ?? 'The selected terminals cannot be connected.',
            seq
          ),
        };
      }

      const sourceComp = state.components.find(
        (c) => c.id === action.connection.sourceComponentId
      )!;
      const targetComp = state.components.find(
        (c) => c.id === action.connection.targetComponentId
      )!;
      const sourceDef = getComponentDefinition(sourceComp.definitionType)!;
      const targetDef = getComponentDefinition(targetComp.definitionType)!;
      const sourceTerm = sourceDef.terminals.find(
        (t) => t.id === action.connection.sourceTerminalId
      )!;
      const targetTerm = targetDef.terminals.find(
        (t) => t.id === action.connection.targetTerminalId
      )!;

      const connSeq = state.nextConnectionSequence;
      const createdAt = Date.now();
      const newConn: VirtualConnection = {
        id: `conn-${connSeq}`,
        sourceComponentId: sourceComp.id,
        sourceTerminalId: sourceTerm.id,
        targetComponentId: targetComp.id,
        targetTerminalId: targetTerm.id,
        signalDomain: validation.resolvedDomain,
        signalMetadata: {
          domain: validation.resolvedDomain,
          sourceDomain: sourceTerm.domain,
          targetDomain: targetTerm.domain,
          createdAt,
        },
      };

      const nextConnections = [...state.connections, newConn];
      const analysis = analyzeCircuitGraph(state.components, nextConnections);
      const createdCycle = analysis.cycles.find((cycle) =>
        cycle.connectionIds.includes(newConn.id)
      );

      let nextMessages = appendMessage(
        state.messages,
        'info',
        'Wire connected',
        `${sourceComp.displayName} (${sourceTerm.name}) → ${targetComp.displayName} (${targetTerm.name}) [${validation.resolvedDomain}].`,
        seq
      );
      if (createdCycle) {
        nextMessages = appendMessage(
          nextMessages,
          'error',
          'Unsupported feedback loop detected',
          createdCycle.reason,
          seq + 1
        );
      }

      return {
        ...state,
        connections: nextConnections,
        selectedComponentId: null,
        selectedConnectionId: newConn.id,
        pendingConnection: null,
        simulationResult: null,
        selectedProbeNodeId: null,
        nextSequence: createdCycle ? seq + 2 : seq + 1,
        nextConnectionSequence: connSeq + 1,
        messages: nextMessages,
      };
    }

    case 'SELECT_CONNECTION': {
      if (
        state.selectedConnectionId === action.connectionId &&
        state.selectedComponentId === null
      ) {
        return state;
      }
      if (
        action.connectionId !== null &&
        !state.connections.some((c) => c.id === action.connectionId)
      ) {
        return state;
      }
      return {
        ...state,
        selectedConnectionId: action.connectionId,
        selectedComponentId: null,
        pendingConnection: null,
      };
    }

    case 'DELETE_CONNECTION': {
      const target = state.connections.find((c) => c.id === action.connectionId);
      if (!target) return state;

      const seq = state.nextSequence;
      const sourceComp = state.components.find((c) => c.id === target.sourceComponentId);
      const targetComp = state.components.find((c) => c.id === target.targetComponentId);

      return {
        ...state,
        connections: state.connections.filter((c) => c.id !== action.connectionId),
        selectedConnectionId:
          state.selectedConnectionId === action.connectionId
            ? null
            : state.selectedConnectionId,
        simulationResult: null,
        selectedProbeNodeId: null,
        nextSequence: seq + 1,
        messages: appendMessage(
          state.messages,
          'info',
          'Wire removed',
          sourceComp && targetComp
            ? `Disconnected ${sourceComp.displayName} from ${targetComp.displayName}.`
            : `Removed connection ${target.id}.`,
          seq
        ),
      };
    }

    case 'MOVE_COMPONENT': {
      const idx = state.components.findIndex((c) => c.id === action.componentId);
      if (idx === -1) return state;

      const useSnap = action.snap ?? state.gridSnapEnabled;
      const nextPos = snapPositionToGrid(action.position, useSnap);
      const current = state.components[idx];
      if (current.position.x === nextPos.x && current.position.y === nextPos.y) {
        return state;
      }

      const nextComponents = state.components.slice();
      nextComponents[idx] = { ...current, position: nextPos };

      return {
        ...state,
        components: nextComponents,
      };
    }

    case 'UPDATE_COMPONENT_PARAM': {
      const idx = state.components.findIndex((c) => c.id === action.componentId);
      if (idx === -1) return state;

      const current = state.components[idx];
      if (current.params[action.paramId] === action.value) return state;

      const nextComponents = state.components.slice();
      nextComponents[idx] = {
        ...current,
        params: {
          ...current.params,
          [action.paramId]: action.value,
        },
      };

      return {
        ...state,
        components: nextComponents,
        simulationResult: null,
      };
    }

    case 'UPDATE_COMPONENT_IMPEDANCE': {
      const idx = state.components.findIndex((c) => c.id === action.componentId);
      if (idx === -1) return state;

      const current = state.components[idx];
      const nextImpedance: ComponentImpedanceConfig = {
        ...current.impedance,
        ...action.impedance,
      };
      const nextComponents = state.components.slice();
      nextComponents[idx] = {
        ...current,
        impedance: nextImpedance,
      };

      // Impedance modeling is an analytical layer on top of open-circuit solver outputs,
      // so updating R_S / R_L / R_0 does not invalidate current simulation samples.
      return {
        ...state,
        components: nextComponents,
      };
    }

    case 'UPDATE_COMPONENT_NOISE': {
      const idx = state.components.findIndex((c) => c.id === action.componentId);
      if (idx === -1) return state;

      const current = state.components[idx];
      const nextNoise: ComponentNoiseConfig = {
        ...current.noise,
        ...action.noise,
      };
      const nextComponents = state.components.slice();
      nextComponents[idx] = {
        ...current,
        noise: nextNoise,
      };

      // Physical noise-figure / temperature settings are analytical overlays for
      // Friis & thermal analysis and do not invalidate current solver samples.
      return {
        ...state,
        components: nextComponents,
      };
    }

    case 'RESET_COMPONENT_PARAMS': {
      const idx = state.components.findIndex((c) => c.id === action.componentId);
      if (idx === -1) return state;

      const current = state.components[idx];
      const def = getComponentDefinition(current.definitionType);
      if (!def) return state;

      const seq = state.nextSequence;
      const nextComponents = state.components.slice();
      nextComponents[idx] = {
        ...current,
        params: buildDefaultParams(def),
        impedance: undefined,
        noise: undefined,
      };

      return {
        ...state,
        components: nextComponents,
        simulationResult: null,
        nextSequence: seq + 1,
        messages: appendMessage(
          state.messages,
          'info',
          `Reset ${current.displayName}`,
          'Restored component parameters to default definition values.',
          seq
        ),
      };
    }

    case 'RENAME_COMPONENT': {
      const idx = state.components.findIndex((c) => c.id === action.componentId);
      if (idx === -1) return state;

      const current = state.components[idx];
      const nextName = action.displayName;
      if (current.displayName === nextName) return state;

      const nextComponents = state.components.slice();
      nextComponents[idx] = { ...current, displayName: nextName };
      return {
        ...state,
        components: nextComponents,
      };
    }

    case 'DUPLICATE_COMPONENT': {
      const source = state.components.find((c) => c.id === action.componentId);
      if (!source) return state;

      const seq = state.nextSequence;
      const offset = WORKBENCH_GRID_SIZE * 2;
      const nextPos = snapPositionToGrid(
        { x: source.position.x + offset, y: source.position.y + offset },
        state.gridSnapEnabled
      );

      const copy: VirtualComponentInstance = {
        ...source,
        id: `${source.definitionType}-${seq}`,
        displayName: nextUniqueDisplayName(
          state.components,
          `${source.displayName} Copy`
        ),
        position: nextPos,
        dimensions: { ...source.dimensions },
        params: { ...source.params },
        impedance: source.impedance ? { ...source.impedance } : undefined,
        noise: source.noise ? { ...source.noise } : undefined,
        createdAt: Date.now(),
      };

      return {
        ...state,
        components: [...state.components, copy],
        selectedComponentId: copy.id,
        simulationResult: null,
        nextSequence: seq + 1,
        messages: appendMessage(
          state.messages,
          'info',
          `Duplicated ${source.displayName}`,
          `Created ${copy.displayName} at (${nextPos.x}, ${nextPos.y}).`,
          seq
        ),
      };
    }

    case 'DELETE_COMPONENT': {
      const target = state.components.find((c) => c.id === action.componentId);
      if (!target) return state;

      const seq = state.nextSequence;
      const remaining = state.components.filter((c) => c.id !== action.componentId);
      const remainingConnections = state.connections.filter(
        (conn) =>
          conn.sourceComponentId !== action.componentId &&
          conn.targetComponentId !== action.componentId
      );
      const removedWireCount = state.connections.length - remainingConnections.length;
      const selectedConnStillExists =
        state.selectedConnectionId !== null &&
        remainingConnections.some((conn) => conn.id === state.selectedConnectionId);
      const pendingStillValid =
        state.pendingConnection !== null &&
        state.pendingConnection.sourceComponentId !== action.componentId;

      return {
        ...state,
        components: remaining,
        connections: remainingConnections,
        selectedComponentId:
          state.selectedComponentId === action.componentId
            ? null
            : state.selectedComponentId,
        selectedConnectionId: selectedConnStillExists
          ? state.selectedConnectionId
          : null,
        pendingConnection: pendingStillValid ? state.pendingConnection : null,
        simulationResult: null,
        selectedProbeNodeId:
          state.selectedProbeNodeId === action.componentId
            ? null
            : state.selectedProbeNodeId,
        nextSequence: seq + 1,
        messages: appendMessage(
          state.messages,
          'info',
          `Removed ${target.displayName}`,
          removedWireCount > 0
            ? `Component deleted along with ${removedWireCount} attached wire${removedWireCount === 1 ? '' : 's'}.`
            : 'Component deleted from workbench.',
          seq
        ),
      };
    }

    case 'SET_VIEWPORT': {
      const nextZoom =
        action.viewport.zoom !== undefined
          ? clampZoom(action.viewport.zoom)
          : state.viewport.zoom;
      return {
        ...state,
        viewport: {
          panX:
            action.viewport.panX !== undefined
              ? Math.round(action.viewport.panX)
              : state.viewport.panX,
          panY:
            action.viewport.panY !== undefined
              ? Math.round(action.viewport.panY)
              : state.viewport.panY,
          zoom: nextZoom,
        },
      };
    }

    case 'RESET_VIEWPORT': {
      return {
        ...state,
        viewport: { ...DEFAULT_VIEWPORT },
      };
    }

    case 'TOGGLE_GRID_SNAP': {
      return {
        ...state,
        gridSnapEnabled: !state.gridSnapEnabled,
      };
    }

    case 'SET_OUTPUT_TAB': {
      return {
        ...state,
        activeOutputTab: action.tab,
      };
    }

    case 'SET_PROBE_NODE': {
      return {
        ...state,
        selectedProbeNodeId: action.nodeId,
      };
    }

    case 'REQUEST_RUN_SIMULATION': {
      const seq = state.nextSequence;
      const result = runCircuitSimulation(state.components, state.connections);

      // Append concise diagnostics into workspace message log
      let nextMessages = state.messages;
      let msgSeq = seq;
      const diagEntries = result.diagnostics.slice(0, 6).reverse();
      for (const d of diagEntries) {
        const title =
          d.stage === 'solver'
            ? result.status === 'ok'
              ? 'Simulation completed'
              : 'Simulation failed'
            : d.stage === 'topology' && /feedback loop/i.test(d.message)
            ? 'Unsupported feedback loop'
            : d.stage === 'topology'
            ? d.componentName ?? 'Circuit topology'
            : d.componentName ?? d.stage;
        nextMessages = appendMessage(
          nextMessages,
          d.severity,
          title,
          d.message,
          msgSeq
        );
        msgSeq += 1;
      }

      // Auto-select most useful probe node: oscilloscope > spectrum analyzer > last executed node
      let nextProbeId: string | null = null;
      let nextTab: VirtualLabOutputTab = state.activeOutputTab;

      if (result.status === 'ok' && result.nodeOrder.length > 0) {
        const scopeNode = result.nodeOrder.find(
          (id) => result.nodeOutputs[id]?.definitionType === 'oscilloscope'
        );
        const specNode = result.nodeOrder.find(
          (id) => result.nodeOutputs[id]?.definitionType === 'spectrum-analyzer'
        );
        if (state.selectedProbeNodeId && result.nodeOutputs[state.selectedProbeNodeId]) {
          nextProbeId = state.selectedProbeNodeId;
        } else if (scopeNode) {
          nextProbeId = scopeNode;
          nextTab = 'time-domain';
        } else if (specNode) {
          nextProbeId = specNode;
          nextTab = 'frequency-domain';
        } else {
          nextProbeId = result.nodeOrder[result.nodeOrder.length - 1];
          if (nextTab === 'messages') nextTab = 'time-domain';
        }
      } else {
        nextTab = 'messages';
      }

      return {
        ...state,
        runState: 'idle',
        activeOutputTab: nextTab,
        simulationResult: result,
        selectedProbeNodeId: nextProbeId,
        nextSequence: msgSeq,
        messages: nextMessages,
      };
    }

    case 'COMMIT_SIMULATION_RESULT': {
      const { result, switchToMessagesOnError = false } = action;
      let nextProbeId: string | null = null;
      let nextTab: VirtualLabOutputTab = state.activeOutputTab;

      if (result.status === 'ok' && result.nodeOrder.length > 0) {
        if (state.selectedProbeNodeId && result.nodeOutputs[state.selectedProbeNodeId]) {
          nextProbeId = state.selectedProbeNodeId;
        } else {
          const scopeNode = result.nodeOrder.find(
            (id) => result.nodeOutputs[id]?.definitionType === 'oscilloscope'
          );
          const specNode = result.nodeOrder.find(
            (id) => result.nodeOutputs[id]?.definitionType === 'spectrum-analyzer'
          );
          nextProbeId = scopeNode ?? specNode ?? result.nodeOrder[result.nodeOrder.length - 1];
        }
      } else if (switchToMessagesOnError) {
        nextTab = 'messages';
      }

      return {
        ...state,
        simulationResult: result,
        selectedProbeNodeId: nextProbeId,
        activeOutputTab: nextTab,
      };
    }

    case 'RESET_SIMULATION_RUNTIME': {
      const seq = state.nextSequence;
      return {
        ...state,
        runState: 'idle',
        simulationResult: null,
        selectedProbeNodeId: null,
        nextSequence: seq + 1,
        messages: appendMessage(
          state.messages,
          'info',
          'Simulation reset',
          'Cleared simulation clock and output buffers while preserving circuit wiring and experiment progress.',
          seq
        ),
      };
    }

    case 'RESET_WORKSPACE': {
      const seq = state.nextSequence;
      const resetComponents = state.components.map((comp) => {
        const def = getComponentDefinition(comp.definitionType);
        return def
          ? { ...comp, params: buildDefaultParams(def), impedance: undefined, noise: undefined }
          : comp;
      });
      return {
        ...state,
        components: resetComponents,
        pendingConnection: null,
        simulationResult: null,
        selectedProbeNodeId: null,
        viewport: { ...DEFAULT_VIEWPORT },
        runState: 'idle',
        nextSequence: seq + 1,
        messages: appendMessage(
          state.messages,
          'info',
          'Workspace view and parameters reset',
          resetComponents.length > 0
            ? 'Viewport recentered to 100%, component parameters restored to defaults, and stale simulation outputs cleared.'
            : 'Viewport recentered to 100%.',
          seq
        ),
      };
    }

    case 'CLEAR_WORKSPACE': {
      const seq = state.nextSequence;
      const removed = state.components.length;
      const removedWires = state.connections.length;
      return {
        ...state,
        components: [],
        connections: [],
        selectedComponentId: null,
        selectedConnectionId: null,
        pendingConnection: null,
        simulationResult: null,
        selectedProbeNodeId: null,
        viewport: { ...DEFAULT_VIEWPORT },
        runState: 'idle',
        nextSequence: seq + 1,
        messages: appendMessage(
          state.messages,
          'info',
          'Workbench cleared',
          removed > 0
            ? `Removed ${removed} component${removed === 1 ? '' : 's'} and ${removedWires} wire${removedWires === 1 ? '' : 's'}, cleared simulation results, and reset viewport.`
            : 'Workbench was already empty.',
          seq
        ),
      };
    }

    case 'CLEAR_MESSAGES': {
      return {
        ...state,
        messages: [],
      };
    }

    case 'RESTORE_CIRCUIT_DESIGN': {
      const nextComponents = action.components.map((c) => ({
        ...c,
        position: { x: c.position.x, y: c.position.y },
        dimensions: { width: c.dimensions.width, height: c.dimensions.height },
        params: { ...c.params },
        ...(c.impedance ? { impedance: { ...c.impedance } } : {}),
        ...(c.noise ? { noise: { ...c.noise } } : {}),
      }));
      const nextConnections = action.connections.map((conn) => ({
        ...conn,
        ...(conn.signalMetadata ? { signalMetadata: { ...conn.signalMetadata } } : {}),
        ...(conn.metadata ? { metadata: { ...conn.metadata } } : {}),
      }));

      const analysis = analyzeCircuitGraph(nextComponents, nextConnections);
      const hasUnsupportedCycle = analysis.cycles.some(
        (c) => c.classification === 'unsupported-feedback'
      );
      const safeSeq = Math.max(action.nextSequence, 1);
      const safeConnSeq = Math.max(action.nextConnectionSequence, 1);
      const originLabel = action.sourceLabel ? ` (${action.sourceLabel})` : '';
      const viewport: VirtualLabViewport = action.viewport
        ? {
            panX: Math.round(action.viewport.panX),
            panY: Math.round(action.viewport.panY),
            zoom: clampZoom(action.viewport.zoom),
          }
        : { ...DEFAULT_VIEWPORT };

      let nextMessages = appendMessage(
        state.messages,
        'info',
        `Loaded "${action.title}"${originLabel}`,
        `Restored ${nextComponents.length} component${nextComponents.length === 1 ? '' : 's'} and ${nextConnections.length} wire${nextConnections.length === 1 ? '' : 's'}. Stale simulation results cleared — press Run / Play to simulate.`,
        safeSeq
      );

      if (hasUnsupportedCycle) {
        nextMessages = appendMessage(
          nextMessages,
          'error',
          'Unsupported feedback loop detected',
          analysis.cycles[0].reason,
          safeSeq + 1
        );
      }

      return {
        ...state,
        components: nextComponents,
        connections: nextConnections,
        selectedComponentId: null,
        selectedConnectionId: null,
        pendingConnection: null,
        viewport,
        runState: 'idle',
        gridSnapEnabled: action.gridSnapEnabled,
        simulationResult: null,
        selectedProbeNodeId: null,
        nextSequence: hasUnsupportedCycle ? safeSeq + 2 : safeSeq + 1,
        nextConnectionSequence: safeConnSeq,
        messages: nextMessages,
      };
    }

    default:
      return state;
  }
}
