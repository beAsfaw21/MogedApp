import {
  areSignalDomainsCompatible,
  getComponentDefinition,
  getTerminalMaxConnections,
  resolveConnectionDomain,
} from '../../content/virtualLab/componentRegistry';
import type {
  BranchingOutputInfo,
  CircuitCycleInfo,
  CircuitGraphAnalysis,
  CircuitValidationIssue,
  ConnectionValidationResult,
  IncompleteRequiredInput,
  TerminalDirection,
  TerminalSignalDomain,
  VirtualComponentDefinition,
  VirtualComponentInstance,
  VirtualComponentPosition,
  VirtualConnection,
  VirtualLabState,
  VirtualTerminalDef,
} from '../../types/virtualLab';

export interface CandidateConnection {
  sourceComponentId: string;
  sourceTerminalId: string;
  targetComponentId: string;
  targetTerminalId: string;
}

export interface WireRouteResult {
  d: string;
  midX: number;
  midY: number;
  isBackwards: boolean;
}

/**
 * Computes the exact world-space anchor coordinate of a component terminal,
 * matching the node geometry rendered by WorkbenchCanvas.
 */
export function getTerminalWorldPosition(
  component: VirtualComponentInstance,
  definition: VirtualComponentDefinition,
  terminalId: string
): VirtualComponentPosition | null {
  const terminal = definition.terminals.find((t) => t.id === terminalId);
  if (!terminal) return null;

  const siblings = definition.terminals.filter((t) => t.side === terminal.side);
  const idx = siblings.findIndex((t) => t.id === terminalId);
  const ratio = (idx + 1) / (siblings.length + 1);

  if (terminal.side === 'left') {
    return {
      x: component.position.x,
      y: component.position.y + component.dimensions.height * ratio,
    };
  }
  if (terminal.side === 'right') {
    return {
      x: component.position.x + component.dimensions.width,
      y: component.position.y + component.dimensions.height * ratio,
    };
  }
  if (terminal.side === 'top') {
    return {
      x: component.position.x + component.dimensions.width * ratio,
      y: component.position.y,
    };
  }
  return {
    x: component.position.x + component.dimensions.width * ratio,
    y: component.position.y + component.dimensions.height,
  };
}

/**
 * Returns the number of existing connections attached to a specific terminal.
 */
export function getTerminalConnectionCount(
  connections: readonly VirtualConnection[],
  componentId: string,
  terminalId: string,
  direction: TerminalDirection
): number {
  let count = 0;
  for (const conn of connections) {
    if (
      direction === 'output' &&
      conn.sourceComponentId === componentId &&
      conn.sourceTerminalId === terminalId
    ) {
      count += 1;
    } else if (
      direction === 'input' &&
      conn.targetComponentId === componentId &&
      conn.targetTerminalId === terminalId
    ) {
      count += 1;
    }
  }
  return count;
}

/**
 * Builds a clean SVG path between two world-space terminal coordinates.
 * Forward wires use a smooth horizontal cubic Bezier. Backward wires
 * (target to the left of source) route cleanly above or below nodes to
 * minimize visual crossing over component bodies.
 */
export function buildWirePath(
  start: VirtualComponentPosition,
  end: VirtualComponentPosition,
  laneOffset = 0
): WireRouteResult {
  const dx = end.x - start.x;
  const dy = end.y - start.y;

  if (dx >= 28) {
    const handle = Math.max(40, Math.min(180, dx * 0.48)) + laneOffset * 12;
    const c1x = start.x + handle;
    const c1y = start.y;
    const c2x = end.x - handle;
    const c2y = end.y;
    // Cubic Bezier midpoint at t = 0.5
    const midX = 0.125 * start.x + 0.375 * c1x + 0.375 * c2x + 0.125 * end.x;
    const midY = 0.125 * start.y + 0.375 * c1y + 0.375 * c2y + 0.125 * end.y;
    return {
      d: `M ${start.x} ${start.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${end.x} ${end.y}`,
      midX,
      midY,
      isBackwards: false,
    };
  }

  // Backward or near-vertical connection: route smoothly around component bodies
  const stub = 34 + Math.abs(laneOffset) * 10;
  const goBelow = dy >= 0;
  const verticalClearance = Math.max(76, Math.abs(dy) * 0.35 + 64) + laneOffset * 18;
  const midRouteY = goBelow
    ? Math.max(start.y, end.y) + verticalClearance
    : Math.min(start.y, end.y) - verticalClearance;

  const p1x = start.x + stub;
  const p2x = end.x - stub;
  const midX = (p1x + p2x) / 2;

  return {
    d: [
      `M ${start.x} ${start.y}`,
      `C ${p1x + 22} ${start.y}, ${p1x + 22} ${midRouteY}, ${midX} ${midRouteY}`,
      `C ${p2x - 22} ${midRouteY}, ${p2x - 22} ${end.y}, ${end.x} ${end.y}`,
    ].join(' '),
    midX,
    midY: midRouteY,
    isBackwards: true,
  };
}

/**
 * Resolves display-ready human label for a signal domain.
 */
export function formatSignalDomainLabel(domain: TerminalSignalDomain): string {
  switch (domain) {
    case 'baseband':
      return 'Baseband';
    case 'passband':
      return 'Passband (RF/IF)';
    case 'control':
      return 'Control';
    default:
      return 'Any (BB/RF)';
  }
}

/**
 * Reusable connection validator driven strictly by component registry definitions
 * and terminal metadata (zero hardcoded UI compatibility rules).
 */
export function validateConnection(
  state: Pick<VirtualLabState, 'components' | 'connections'>,
  candidate: CandidateConnection
): ConnectionValidationResult {
  const sourceComp = state.components.find((c) => c.id === candidate.sourceComponentId);
  const targetComp = state.components.find((c) => c.id === candidate.targetComponentId);

  if (!sourceComp || !targetComp) {
    return {
      valid: false,
      code: 'missing-component',
      reason: 'Source or destination component does not exist on the workbench.',
    };
  }

  const sourceDef = getComponentDefinition(sourceComp.definitionType);
  const targetDef = getComponentDefinition(targetComp.definitionType);
  if (!sourceDef || !targetDef) {
    return {
      valid: false,
      code: 'missing-definition',
      reason: 'Component definition not found in the analog equipment registry.',
    };
  }

  const sourceTerm: VirtualTerminalDef | undefined = sourceDef.terminals.find(
    (t) => t.id === candidate.sourceTerminalId
  );
  const targetTerm: VirtualTerminalDef | undefined = targetDef.terminals.find(
    (t) => t.id === candidate.targetTerminalId
  );

  if (!sourceTerm || !targetTerm) {
    return {
      valid: false,
      code: 'missing-terminal',
      reason: 'Selected source or destination terminal does not exist.',
    };
  }

  if (sourceTerm.direction !== 'output' || targetTerm.direction !== 'input') {
    let reason = 'Connections must go from an output terminal to an input terminal.';
    if (sourceTerm.direction === 'input' && targetTerm.direction === 'input') {
      reason = 'Cannot connect two input terminals together.';
    } else if (sourceTerm.direction === 'output' && targetTerm.direction === 'output') {
      reason = 'Cannot connect two output terminals together.';
    } else if (sourceTerm.direction === 'input' && targetTerm.direction === 'output') {
      reason = 'Start wiring from an output terminal and end on an input terminal.';
    }
    return {
      valid: false,
      code: 'invalid-direction',
      reason,
    };
  }

  if (candidate.sourceComponentId === candidate.targetComponentId) {
    return {
      valid: false,
      code: 'self-connection',
      reason: `Cannot connect ${sourceComp.displayName} to itself.`,
    };
  }

  const duplicate = state.connections.some(
    (conn) =>
      conn.sourceComponentId === candidate.sourceComponentId &&
      conn.sourceTerminalId === candidate.sourceTerminalId &&
      conn.targetComponentId === candidate.targetComponentId &&
      conn.targetTerminalId === candidate.targetTerminalId
  );
  if (duplicate) {
    return {
      valid: false,
      code: 'duplicate-connection',
      reason: `${sourceComp.displayName} (${sourceTerm.name}) is already connected to ${targetComp.displayName} (${targetTerm.name}).`,
    };
  }

  if (!areSignalDomainsCompatible(sourceTerm.domain, targetTerm.domain)) {
    return {
      valid: false,
      code: 'incompatible-domain',
      reason: `Incompatible signal domains: ${formatSignalDomainLabel(sourceTerm.domain)} cannot drive ${formatSignalDomainLabel(targetTerm.domain)}.`,
    };
  }

  const sourceMax = getTerminalMaxConnections(sourceTerm);
  const sourceCount = getTerminalConnectionCount(
    state.connections,
    sourceComp.id,
    sourceTerm.id,
    'output'
  );
  if (sourceCount >= sourceMax) {
    return {
      valid: false,
      code: 'source-capacity-exceeded',
      reason: `${sourceComp.displayName} (${sourceTerm.name}) has reached its output limit (${sourceMax}).`,
    };
  }

  const targetMax = getTerminalMaxConnections(targetTerm);
  const targetCount = getTerminalConnectionCount(
    state.connections,
    targetComp.id,
    targetTerm.id,
    'input'
  );
  if (targetCount >= targetMax) {
    return {
      valid: false,
      code: 'target-capacity-exceeded',
      reason: `${targetComp.displayName} (${targetTerm.name}) already has a connected driver (max ${targetMax}). Disconnect it first.`,
    };
  }

  return {
    valid: true,
    resolvedDomain: resolveConnectionDomain(sourceTerm.domain, targetTerm.domain),
  };
}

/**
 * Finds strongly connected components using Tarjan's algorithm so multi-node
 * and overlapping feedback loops are detected accurately.
 */
function findStronglyConnectedComponents(
  nodeIds: readonly string[],
  outgoingAdj: Map<string, string[]>
): string[][] {
  let index = 0;
  const indices = new Map<string, number>();
  const lowLink = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const sccs: string[][] = [];

  const strongConnect = (v: string) => {
    indices.set(v, index);
    lowLink.set(v, index);
    index += 1;
    stack.push(v);
    onStack.add(v);

    for (const w of outgoingAdj.get(v) ?? []) {
      if (!indices.has(w)) {
        strongConnect(w);
        lowLink.set(v, Math.min(lowLink.get(v)!, lowLink.get(w)!));
      } else if (onStack.has(w)) {
        lowLink.set(v, Math.min(lowLink.get(v)!, indices.get(w)!));
      }
    }

    if (lowLink.get(v) === indices.get(v)) {
      const scc: string[] = [];
      let w: string;
      do {
        w = stack.pop()!;
        onStack.delete(w);
        scc.push(w);
      } while (w !== v);
      sccs.push(scc);
    }
  };

  for (const id of nodeIds) {
    if (!indices.has(id)) {
      strongConnect(id);
    }
  }

  return sccs;
}

/**
 * Analyzes the current workbench circuit graph independently of UI rendering:
 * - Undirected connected components & isolated nodes
 * - Incomplete required input terminals
 * - Branching (fan-out) output terminals
 * - Topological execution dependency order (Kahn's algorithm)
 * - Cycle detection with explicit feedback classification
 */
export function analyzeCircuitGraph(
  components: readonly VirtualComponentInstance[],
  connections: readonly VirtualConnection[]
): CircuitGraphAnalysis {
  const nodeMap = new Map<string, VirtualComponentInstance>(
    components.map((c) => [c.id, c])
  );
  const nodeIds = components.map((c) => c.id);

  // Build valid directed & undirected adjacency lists
  const validConnections = connections.filter(
    (conn) => nodeMap.has(conn.sourceComponentId) && nodeMap.has(conn.targetComponentId)
  );
  const outgoingAdj = new Map<string, string[]>();
  const undirectedAdj = new Map<string, Set<string>>();
  const inDegree = new Map<string, number>();

  for (const id of nodeIds) {
    outgoingAdj.set(id, []);
    undirectedAdj.set(id, new Set());
    inDegree.set(id, 0);
  }

  for (const conn of validConnections) {
    outgoingAdj.get(conn.sourceComponentId)!.push(conn.targetComponentId);
    inDegree.set(conn.targetComponentId, (inDegree.get(conn.targetComponentId) ?? 0) + 1);
    undirectedAdj.get(conn.sourceComponentId)!.add(conn.targetComponentId);
    undirectedAdj.get(conn.targetComponentId)!.add(conn.sourceComponentId);
  }

  // 1. Undirected connected components
  const visited = new Set<string>();
  const connectedComponents: string[][] = [];
  for (const id of nodeIds) {
    if (visited.has(id)) continue;
    const group: string[] = [];
    const queue = [id];
    visited.add(id);
    while (queue.length > 0) {
      const curr = queue.shift()!;
      group.push(curr);
      for (const neighbor of undirectedAdj.get(curr) ?? []) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          queue.push(neighbor);
        }
      }
    }
    connectedComponents.push(group);
  }

  // 2. Disconnected (isolated degree-0) components
  const disconnectedComponentIds = nodeIds.filter(
    (id) => (undirectedAdj.get(id)?.size ?? 0) === 0
  );

  // 3. Incomplete required inputs
  const incompleteRequiredInputs: IncompleteRequiredInput[] = [];
  for (const comp of components) {
    const def = getComponentDefinition(comp.definitionType);
    if (!def) continue;
    for (const term of def.terminals) {
      if (term.direction === 'input' && term.required) {
        const count = getTerminalConnectionCount(
          validConnections,
          comp.id,
          term.id,
          'input'
        );
        if (count === 0) {
          incompleteRequiredInputs.push({
            componentId: comp.id,
            componentName: comp.displayName,
            terminalId: term.id,
            terminalName: term.name,
            domain: term.domain,
          });
        }
      }
    }
  }

  // 4. Branching (fan-out) output terminals
  const branchingOutputs: BranchingOutputInfo[] = [];
  for (const comp of components) {
    const def = getComponentDefinition(comp.definitionType);
    if (!def) continue;
    for (const term of def.terminals) {
      if (term.direction !== 'output') continue;
      const outConns = validConnections.filter(
        (c) => c.sourceComponentId === comp.id && c.sourceTerminalId === term.id
      );
      if (outConns.length > 1) {
        branchingOutputs.push({
          componentId: comp.id,
          componentName: comp.displayName,
          terminalId: term.id,
          terminalName: term.name,
          connectionIds: outConns.map((c) => c.id),
          targetCount: outConns.length,
        });
      }
    }
  }

  // 5. Topological execution order via Kahn's algorithm
  const workInDegree = new Map(inDegree);
  const readyQueue: string[] = [];
  for (const id of nodeIds) {
    if ((workInDegree.get(id) ?? 0) === 0) {
      readyQueue.push(id);
    }
  }
  const executionOrder: string[] = [];
  while (readyQueue.length > 0) {
    const curr = readyQueue.shift()!;
    executionOrder.push(curr);
    for (const next of outgoingAdj.get(curr) ?? []) {
      const nextDeg = (workInDegree.get(next) ?? 0) - 1;
      workInDegree.set(next, nextDeg);
      if (nextDeg === 0) {
        readyQueue.push(next);
      }
    }
  }

  // 6. Explicit cycle detection & feedback classification
  const sccs = findStronglyConnectedComponents(nodeIds, outgoingAdj);
  const cycles: CircuitCycleInfo[] = [];
  let cycleIdx = 1;
  for (const scc of sccs) {
    const hasSelfEdge =
      scc.length === 1 &&
      validConnections.some(
        (c) => c.sourceComponentId === scc[0] && c.targetComponentId === scc[0]
      );
    if (scc.length > 1 || hasSelfEdge) {
      const memberSet = new Set(scc);
      const cycleConnIds = validConnections
        .filter(
          (c) => memberSet.has(c.sourceComponentId) && memberSet.has(c.targetComponentId)
        )
        .map((c) => c.id);
      const names = scc.map((id) => nodeMap.get(id)?.displayName ?? id).join(' → ');
      // Analog blocks currently have no explicit delay/phase-loop solver element,
      // so every feedback cycle is explicitly flagged as unsupported.
      cycles.push({
        id: `cycle-${cycleIdx}`,
        classification: 'unsupported-feedback',
        componentIds: scc,
        connectionIds: cycleConnIds,
        reason: `Unsupported feedback loop detected (${names}). Acyclic forward signal flow is required until a feedback/delay block is supported.`,
      });
      cycleIdx += 1;
    }
  }

  // 7. Structured diagnostic issues
  const issues: CircuitValidationIssue[] = [];

  for (const cycle of cycles) {
    issues.push({
      id: `issue-${cycle.id}`,
      severity: 'error',
      code: 'unsupported-feedback',
      title: 'Unsupported feedback loop',
      detail: cycle.reason,
      componentIds: cycle.componentIds,
      connectionIds: cycle.connectionIds,
    });
  }

  for (const missing of incompleteRequiredInputs) {
    issues.push({
      id: `issue-req-${missing.componentId}-${missing.terminalId}`,
      severity: 'warning',
      code: 'incomplete-required-input',
      title: `Missing required input: ${missing.componentName}`,
      detail: `Connect a compatible ${formatSignalDomainLabel(missing.domain)} source to "${missing.terminalName}".`,
      componentIds: [missing.componentId],
      connectionIds: [],
    });
  }

  if (components.length > 1 && disconnectedComponentIds.length > 0) {
    const names = disconnectedComponentIds
      .map((id) => nodeMap.get(id)?.displayName ?? id)
      .join(', ');
    issues.push({
      id: 'issue-disconnected',
      severity: 'info',
      code: 'disconnected-component',
      title: `${disconnectedComponentIds.length} disconnected component${disconnectedComponentIds.length === 1 ? '' : 's'}`,
      detail: `Not wired to any signal path: ${names}.`,
      componentIds: disconnectedComponentIds,
      connectionIds: [],
    });
  }

  const multiNodeGroups = connectedComponents.filter((g) => g.length > 1);
  if (multiNodeGroups.length > 1) {
    issues.push({
      id: 'issue-subcircuits',
      severity: 'info',
      code: 'multiple-subcircuits',
      title: `${multiNodeGroups.length} separate signal chains`,
      detail: 'The workbench contains independent subcircuits that are not linked together.',
      componentIds: multiNodeGroups.flat(),
      connectionIds: [],
    });
  }

  const hasUnsupportedCycle = cycles.some(
    (c) => c.classification === 'unsupported-feedback'
  );
  const isReadyForSimulation =
    components.length >= 2 &&
    validConnections.length >= 1 &&
    !hasUnsupportedCycle &&
    incompleteRequiredInputs.length === 0;

  return {
    connectedComponents,
    disconnectedComponentIds,
    incompleteRequiredInputs,
    branchingOutputs,
    executionOrder,
    hasCycles: cycles.length > 0,
    cycles,
    issues,
    isReadyForSimulation,
  };
}
