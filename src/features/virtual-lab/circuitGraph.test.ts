import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  areSignalDomainsCompatible,
  getComponentDefinition,
  resolveConnectionDomain,
} from '../../content/virtualLab/componentRegistry.ts';
import {
  analyzeCircuitGraph,
  buildWirePath,
  getTerminalConnectionCount,
  getTerminalWorldPosition,
  validateConnection,
} from './circuitGraph.ts';
import {
  createInitialVirtualLabState,
  screenToWorld,
  virtualLabReducer,
  worldToScreen,
} from './virtualLabState.ts';

function addBlock(
  state: ReturnType<typeof createInitialVirtualLabState>,
  definitionType: string,
  position: { x: number; y: number }
) {
  const next = virtualLabReducer(state, {
    type: 'ADD_COMPONENT',
    definitionType,
    position,
  });
  return { state: next, component: next.components[next.components.length - 1] };
}

describe('Circuit connection validation rules', () => {
  it('enforces signal domain compatibility strictly from registry metadata', () => {
    assert.equal(areSignalDomainsCompatible('baseband', 'baseband'), true);
    assert.equal(areSignalDomainsCompatible('passband', 'passband'), true);
    assert.equal(areSignalDomainsCompatible('baseband', 'any'), true);
    assert.equal(areSignalDomainsCompatible('any', 'passband'), true);
    assert.equal(areSignalDomainsCompatible('any', 'any'), true);
    assert.equal(areSignalDomainsCompatible('baseband', 'passband'), false);
    assert.equal(areSignalDomainsCompatible('passband', 'baseband'), false);
    assert.equal(areSignalDomainsCompatible('control', 'baseband'), false);
    assert.equal(areSignalDomainsCompatible('control', 'control'), true);

    assert.equal(resolveConnectionDomain('any', 'passband'), 'passband');
    assert.equal(resolveConnectionDomain('baseband', 'any'), 'baseband');
  });

  it('accepts valid output-to-input connections and records signal metadata', () => {
    let state = createInitialVirtualLabState();
    const s1 = addBlock(state, 'sine-source', { x: -240, y: 0 });
    const s2 = addBlock(s1.state, 'am-modulator', { x: 0, y: 0 });
    const s3 = addBlock(s2.state, 'carrier-oscillator', { x: -240, y: 144 });
    state = s3.state;

    // Baseband message -> AM Msg input
    const msgCheck = validateConnection(state, {
      sourceComponentId: s1.component.id,
      sourceTerminalId: 'out',
      targetComponentId: s2.component.id,
      targetTerminalId: 'message-in',
    });
    assert.equal(msgCheck.valid, true);
    assert.equal(msgCheck.resolvedDomain, 'baseband');

    state = virtualLabReducer(state, {
      type: 'ADD_CONNECTION',
      connection: {
        sourceComponentId: s1.component.id,
        sourceTerminalId: 'out',
        targetComponentId: s2.component.id,
        targetTerminalId: 'message-in',
      },
    });
    assert.equal(state.connections.length, 1);
    assert.equal(state.connections[0].signalDomain, 'baseband');
    assert.equal(state.connections[0].signalMetadata?.sourceDomain, 'baseband');
    assert.equal(state.connections[0].signalMetadata?.targetDomain, 'baseband');

    // Passband carrier -> AM Carr input
    state = virtualLabReducer(state, {
      type: 'ADD_CONNECTION',
      connection: {
        sourceComponentId: s3.component.id,
        sourceTerminalId: 'out',
        targetComponentId: s2.component.id,
        targetTerminalId: 'carrier-in',
      },
    });
    assert.equal(state.connections.length, 2);
    assert.equal(state.connections[1].signalDomain, 'passband');
  });

  it('rejects input-to-input, output-to-output, reversed direction, self-loops, duplicates, and domain mismatches', () => {
    let state = createInitialVirtualLabState();
    const src = addBlock(state, 'sine-source', { x: -240, y: 0 });
    const carrier = addBlock(src.state, 'carrier-oscillator', { x: -240, y: 144 });
    const am = addBlock(carrier.state, 'am-modulator', { x: 0, y: 0 });
    const scope = addBlock(am.state, 'oscilloscope', { x: 264, y: 0 });
    state = scope.state;

    // Input -> Input
    const inToIn = validateConnection(state, {
      sourceComponentId: am.component.id,
      sourceTerminalId: 'message-in',
      targetComponentId: scope.component.id,
      targetTerminalId: 'ch1',
    });
    assert.equal(inToIn.valid, false);
    assert.equal(inToIn.code, 'invalid-direction');

    // Output -> Output
    const outToOut = validateConnection(state, {
      sourceComponentId: src.component.id,
      sourceTerminalId: 'out',
      targetComponentId: carrier.component.id,
      targetTerminalId: 'out',
    });
    assert.equal(outToOut.valid, false);
    assert.equal(outToOut.code, 'invalid-direction');

    // Reversed Input -> Output
    const reversed = validateConnection(state, {
      sourceComponentId: am.component.id,
      sourceTerminalId: 'message-in',
      targetComponentId: src.component.id,
      targetTerminalId: 'out',
    });
    assert.equal(reversed.valid, false);
    assert.equal(reversed.code, 'invalid-direction');

    // Self-connection
    const self = validateConnection(state, {
      sourceComponentId: am.component.id,
      sourceTerminalId: 'rf-out',
      targetComponentId: am.component.id,
      targetTerminalId: 'carrier-in',
    });
    assert.equal(self.valid, false);
    assert.equal(self.code, 'self-connection');

    // Incompatible domain: baseband sine -> passband carrier-in
    const mismatch = validateConnection(state, {
      sourceComponentId: src.component.id,
      sourceTerminalId: 'out',
      targetComponentId: am.component.id,
      targetTerminalId: 'carrier-in',
    });
    assert.equal(mismatch.valid, false);
    assert.equal(mismatch.code, 'incompatible-domain');

    // Incompatible domain: passband carrier -> baseband message-in
    const mismatch2 = validateConnection(state, {
      sourceComponentId: carrier.component.id,
      sourceTerminalId: 'out',
      targetComponentId: am.component.id,
      targetTerminalId: 'message-in',
    });
    assert.equal(mismatch2.valid, false);
    assert.equal(mismatch2.code, 'incompatible-domain');

    // Add valid wire then verify duplicate rejection
    state = virtualLabReducer(state, {
      type: 'ADD_CONNECTION',
      connection: {
        sourceComponentId: src.component.id,
        sourceTerminalId: 'out',
        targetComponentId: am.component.id,
        targetTerminalId: 'message-in',
      },
    });
    const dup = validateConnection(state, {
      sourceComponentId: src.component.id,
      sourceTerminalId: 'out',
      targetComponentId: am.component.id,
      targetTerminalId: 'message-in',
    });
    assert.equal(dup.valid, false);
    assert.equal(dup.code, 'duplicate-connection');

    // Attempting rejected connection leaves state intact and logs warning
    const prevConnCount = state.connections.length;
    state = virtualLabReducer(state, {
      type: 'ADD_CONNECTION',
      connection: {
        sourceComponentId: carrier.component.id,
        sourceTerminalId: 'out',
        targetComponentId: am.component.id,
        targetTerminalId: 'message-in',
      },
    });
    assert.equal(state.connections.length, prevConnCount);
    assert.equal(state.messages[0].severity, 'warning');
  });

  it('enforces single-driver input capacity while allowing output branching', () => {
    let state = createInitialVirtualLabState();
    const src1 = addBlock(state, 'sine-source', { x: -264, y: -72 });
    const src2 = addBlock(src1.state, 'multi-tone-source', { x: -264, y: 72 });
    const am = addBlock(src2.state, 'am-modulator', { x: 0, y: 0 });
    const scope = addBlock(am.state, 'oscilloscope', { x: 264, y: -72 });
    const spec = addBlock(scope.state, 'spectrum-analyzer', { x: 264, y: 72 });
    state = spec.state;

    // src1 -> am.message-in
    state = virtualLabReducer(state, {
      type: 'ADD_CONNECTION',
      connection: {
        sourceComponentId: src1.component.id,
        sourceTerminalId: 'out',
        targetComponentId: am.component.id,
        targetTerminalId: 'message-in',
      },
    });

    // src2 -> am.message-in must be rejected (maxConnections = 1)
    const capCheck = validateConnection(state, {
      sourceComponentId: src2.component.id,
      sourceTerminalId: 'out',
      targetComponentId: am.component.id,
      targetTerminalId: 'message-in',
    });
    assert.equal(capCheck.valid, false);
    assert.equal(capCheck.code, 'target-capacity-exceeded');

    // src1 output branches to both am.message-in and scope.ch1
    state = virtualLabReducer(state, {
      type: 'ADD_CONNECTION',
      connection: {
        sourceComponentId: src1.component.id,
        sourceTerminalId: 'out',
        targetComponentId: scope.component.id,
        targetTerminalId: 'ch1',
      },
    });
    // am.rf-out branches to scope.ch2 and spec.in
    state = virtualLabReducer(state, {
      type: 'ADD_CONNECTION',
      connection: {
        sourceComponentId: am.component.id,
        sourceTerminalId: 'rf-out',
        targetComponentId: scope.component.id,
        targetTerminalId: 'ch2',
      },
    });
    state = virtualLabReducer(state, {
      type: 'ADD_CONNECTION',
      connection: {
        sourceComponentId: am.component.id,
        sourceTerminalId: 'rf-out',
        targetComponentId: spec.component.id,
        targetTerminalId: 'in',
      },
    });

    assert.equal(
      getTerminalConnectionCount(state.connections, src1.component.id, 'out', 'output'),
      2
    );
    const analysis = analyzeCircuitGraph(state.components, state.connections);
    assert.equal(analysis.branchingOutputs.length, 2);
  });
});

describe('Connection lifecycle, deletion, ID uniqueness, and geometry attachment', () => {
  it('never collides connection IDs after deletion or workspace clear and cleans up on component delete', () => {
    let state = createInitialVirtualLabState();
    const s1 = addBlock(state, 'sine-source', { x: -240, y: 0 });
    const s2 = addBlock(s1.state, 'gain-stage', { x: 0, y: 0 });
    const s3 = addBlock(s2.state, 'oscilloscope', { x: 240, y: 0 });
    state = s3.state;

    state = virtualLabReducer(state, {
      type: 'ADD_CONNECTION',
      connection: {
        sourceComponentId: s1.component.id,
        sourceTerminalId: 'out',
        targetComponentId: s2.component.id,
        targetTerminalId: 'in',
      },
    });
    state = virtualLabReducer(state, {
      type: 'ADD_CONNECTION',
      connection: {
        sourceComponentId: s2.component.id,
        sourceTerminalId: 'out',
        targetComponentId: s3.component.id,
        targetTerminalId: 'ch1',
      },
    });

    const firstId = state.connections[0].id;
    const secondId = state.connections[1].id;
    assert.notEqual(firstId, secondId);

    // Delete single wire
    state = virtualLabReducer(state, {
      type: 'DELETE_CONNECTION',
      connectionId: firstId,
    });
    assert.equal(state.connections.length, 1);

    // Delete middle component -> attached wire removed & selectedConnectionId cleared
    state = virtualLabReducer(state, {
      type: 'SELECT_CONNECTION',
      connectionId: secondId,
    });
    assert.equal(state.selectedConnectionId, secondId);

    state = virtualLabReducer(state, {
      type: 'START_CONNECTION',
      draft: { sourceComponentId: s2.component.id, sourceTerminalId: 'out' },
    });
    state = virtualLabReducer(state, {
      type: 'DELETE_COMPONENT',
      componentId: s2.component.id,
    });
    assert.equal(state.connections.length, 0);
    assert.equal(state.selectedConnectionId, null);
    assert.equal(state.pendingConnection, null);

    // Clear workspace preserves monotonic connection ID sequence
    state = virtualLabReducer(state, { type: 'CLEAR_WORKSPACE' });
    const a = addBlock(state, 'sine-source', { x: -192, y: 0 });
    const b = addBlock(a.state, 'oscilloscope', { x: 96, y: 0 });
    state = virtualLabReducer(b.state, {
      type: 'ADD_CONNECTION',
      connection: {
        sourceComponentId: a.component.id,
        sourceTerminalId: 'out',
        targetComponentId: b.component.id,
        targetTerminalId: 'ch1',
      },
    });
    const postClearId = state.connections[0].id;
    assert.notEqual(postClearId, firstId);
    assert.notEqual(postClearId, secondId);
  });

  it('keeps wire terminal anchor positions attached on component move and accurate under zoom/pan', () => {
    let state = createInitialVirtualLabState();
    const src = addBlock(state, 'sine-source', { x: -240, y: 0 });
    const dst = addBlock(src.state, 'oscilloscope', { x: 120, y: 0 });
    state = dst.state;

    const srcDef = getComponentDefinition('sine-source')!;
    const dstDef = getComponentDefinition('oscilloscope')!;

    const startBefore = getTerminalWorldPosition(state.components[0], srcDef, 'out')!;
    const endBefore = getTerminalWorldPosition(state.components[1], dstDef, 'ch1')!;
    const routeBefore = buildWirePath(startBefore, endBefore);

    // Move destination component
    state = virtualLabReducer(state, {
      type: 'MOVE_COMPONENT',
      componentId: dst.component.id,
      position: { x: 312, y: 144 },
      snap: true,
    });
    const endAfter = getTerminalWorldPosition(state.components[1], dstDef, 'ch1')!;
    const routeAfter = buildWirePath(startBefore, endAfter);

    assert.equal(endAfter.x, 312);
    assert.equal(endAfter.y, 144 + dstDef.defaultDimensions.height / 3);
    assert.notEqual(routeBefore.d, routeAfter.d);

    // Backward wire routing
    const backRoute = buildWirePath({ x: 300, y: 0 }, { x: 0, y: 40 });
    assert.equal(backRoute.isBackwards, true);

    // Verify zoom/pan screen projection round-trip for terminal anchor
    const viewport = { panX: -85, panY: 60, zoom: 1.35 };
    const screen = worldToScreen(endAfter.x, endAfter.y, viewport, 1024, 640);
    const roundTrip = screenToWorld(screen.x, screen.y, viewport, 1024, 640);
    assert.ok(Math.abs(roundTrip.x - endAfter.x) < 1e-6);
    assert.ok(Math.abs(roundTrip.y - endAfter.y) < 1e-6);
  });
});

describe('Circuit graph analysis and feedback cycle classification', () => {
  it('identifies connected components, isolated blocks, missing required inputs, and topological order', () => {
    let state = createInitialVirtualLabState();
    const src = addBlock(state, 'sine-source', { x: -360, y: 0 });
    const am = addBlock(src.state, 'am-modulator', { x: -120, y: 0 });
    const awgn = addBlock(am.state, 'awgn-channel', { x: 120, y: 0 });
    const scope = addBlock(awgn.state, 'oscilloscope', { x: 360, y: 0 });
    const orphan = addBlock(scope.state, 'spectrum-analyzer', { x: 120, y: 192 });
    state = orphan.state;

    const connect = (
      from: string,
      fromTerm: string,
      to: string,
      toTerm: string
    ) => {
      state = virtualLabReducer(state, {
        type: 'ADD_CONNECTION',
        connection: {
          sourceComponentId: from,
          sourceTerminalId: fromTerm,
          targetComponentId: to,
          targetTerminalId: toTerm,
        },
      });
    };

    connect(src.component.id, 'out', am.component.id, 'message-in');
    connect(am.component.id, 'rf-out', awgn.component.id, 'in');
    connect(awgn.component.id, 'out', scope.component.id, 'ch1');

    const analysis = analyzeCircuitGraph(state.components, state.connections);
    assert.equal(analysis.connectedComponents.length, 2);
    assert.deepEqual(analysis.disconnectedComponentIds, [orphan.component.id]);
    assert.equal(analysis.incompleteRequiredInputs.length, 1);
    assert.equal(analysis.incompleteRequiredInputs[0].componentId, orphan.component.id);
    assert.equal(analysis.hasCycles, false);
    assert.equal(analysis.isReadyForSimulation, false);

    // Topological order places upstream blocks strictly before downstream blocks
    const idx = (id: string) => analysis.executionOrder.indexOf(id);
    assert.ok(idx(src.component.id) < idx(am.component.id));
    assert.ok(idx(am.component.id) < idx(awgn.component.id));
    assert.ok(idx(awgn.component.id) < idx(scope.component.id));
  });

  it('detects feedback cycles and explicitly classifies them as unsupported-feedback', () => {
    let state = createInitialVirtualLabState();
    const g1 = addBlock(state, 'gain-stage', { x: -168, y: 0 });
    const lpf = addBlock(g1.state, 'lowpass-filter', { x: 96, y: 0 });
    state = lpf.state;

    state = virtualLabReducer(state, {
      type: 'ADD_CONNECTION',
      connection: {
        sourceComponentId: g1.component.id,
        sourceTerminalId: 'out',
        targetComponentId: lpf.component.id,
        targetTerminalId: 'in',
      },
    });
    state = virtualLabReducer(state, {
      type: 'ADD_CONNECTION',
      connection: {
        sourceComponentId: lpf.component.id,
        sourceTerminalId: 'out',
        targetComponentId: g1.component.id,
        targetTerminalId: 'in',
      },
    });

    const analysis = analyzeCircuitGraph(state.components, state.connections);
    assert.equal(analysis.hasCycles, true);
    assert.equal(analysis.cycles.length, 1);
    assert.equal(analysis.cycles[0].classification, 'unsupported-feedback');
    assert.equal(analysis.cycles[0].componentIds.length, 2);
    assert.equal(analysis.cycles[0].connectionIds.length, 2);
    assert.equal(analysis.isReadyForSimulation, false);
    assert.equal(analysis.executionOrder.length, 0);

    // Running simulation honestly reports the unsupported feedback loop error
    state = virtualLabReducer(state, { type: 'REQUEST_RUN_SIMULATION' });
    assert.equal(state.messages[0].severity, 'error');
    assert.match(state.messages[0].title, /feedback loop/i);
  });
});
