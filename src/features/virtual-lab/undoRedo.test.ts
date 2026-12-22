import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeDesignSignature,
  createCircuitDesign,
  prepareRestoredWorkspace,
  serializeWorkspaceToSnapshot,
} from './designEngine.ts';
import { runCircuitSimulation } from './numericalEngine.ts';
import {
  DEFAULT_COALESCE_WINDOW_MS,
  DEFAULT_HISTORY_LIMIT,
  canRedo,
  canUndo,
  createInitialStateWithHistory,
  getRedoLabel,
  getUndoLabel,
  isEditableKeyboardTarget,
  resolveHistoryShortcut,
  virtualLabHistoryReducer,
  type VirtualLabHistoryAction,
  type VirtualLabStateWithHistory,
} from './undoRedo.ts';

function dispatch(
  state: VirtualLabStateWithHistory,
  action: VirtualLabHistoryAction,
  now?: number,
  coalesceWindowMs?: number
): VirtualLabStateWithHistory {
  return virtualLabHistoryReducer(state, action, {
    ...(now !== undefined ? { now } : {}),
    ...(coalesceWindowMs !== undefined ? { coalesceWindowMs } : {}),
  });
}

function buildWiredChain(startTime = 1_000) {
  let s = createInitialStateWithHistory();
  s = dispatch(
    s,
    { type: 'ADD_COMPONENT', definitionType: 'sine-source', position: { x: -240, y: 0 } },
    startTime
  );
  const srcId = s.workspace.components[0].id;

  s = dispatch(
    s,
    { type: 'ADD_COMPONENT', definitionType: 'gain-stage', position: { x: 0, y: 0 } },
    startTime + 1_000
  );
  const ampId = s.workspace.components[1].id;

  s = dispatch(
    s,
    { type: 'ADD_COMPONENT', definitionType: 'oscilloscope', position: { x: 240, y: 0 } },
    startTime + 2_000
  );
  const scopeId = s.workspace.components[2].id;

  s = dispatch(
    s,
    {
      type: 'ADD_CONNECTION',
      connection: {
        sourceComponentId: srcId,
        sourceTerminalId: 'out',
        targetComponentId: ampId,
        targetTerminalId: 'in',
      },
    },
    startTime + 3_000
  );
  s = dispatch(
    s,
    {
      type: 'ADD_CONNECTION',
      connection: {
        sourceComponentId: ampId,
        sourceTerminalId: 'out',
        targetComponentId: scopeId,
        targetTerminalId: 'ch1',
      },
    },
    startTime + 4_000
  );

  return { state: s, srcId, ampId, scopeId };
}

describe('Virtual Lab Undo/Redo History', () => {
  it('starts with empty history and disables undo/redo', () => {
    const initial = createInitialStateWithHistory();
    assert.equal(canUndo(initial.history), false);
    assert.equal(canRedo(initial.history), false);
    assert.equal(getUndoLabel(initial.history), null);
    assert.equal(getRedoLabel(initial.history), null);
    assert.equal(initial.history.maxEntries, DEFAULT_HISTORY_LIMIT);

    assert.equal(dispatch(initial, { type: 'UNDO' }), initial);
    assert.equal(dispatch(initial, { type: 'REDO' }), initial);
  });

  it('undoes and redoes component placement with preserved IDs and positions', () => {
    let s = createInitialStateWithHistory();
    s = dispatch(s, {
      type: 'ADD_COMPONENT',
      definitionType: 'sine-source',
      position: { x: 100, y: -40 },
    });
    assert.equal(s.workspace.components.length, 1);
    const placed = structuredClone(s.workspace.components[0]);
    assert.equal(canUndo(s.history), true);
    assert.match(getUndoLabel(s.history) ?? '', /Add /);

    s = dispatch(s, { type: 'UNDO' });
    assert.equal(s.workspace.components.length, 0);
    assert.equal(canUndo(s.history), false);
    assert.equal(canRedo(s.history), true);

    s = dispatch(s, { type: 'REDO' });
    assert.equal(s.workspace.components.length, 1);
    assert.equal(s.workspace.components[0].id, placed.id);
    assert.deepEqual(s.workspace.components[0].position, placed.position);
    assert.equal(canRedo(s.history), false);
  });

  it('restores deleted component AND all attached connections on undo, then removes both on redo', () => {
    const built = buildWiredChain();
    let s = built.state;
    assert.equal(s.workspace.components.length, 3);
    assert.equal(s.workspace.connections.length, 2);

    const ampBeforeDelete = structuredClone(
      s.workspace.components.find((c) => c.id === built.ampId)!
    );
    const wiresBeforeDelete = structuredClone(s.workspace.connections);

    s = dispatch(s, { type: 'DELETE_COMPONENT', componentId: built.ampId }, 10_000);
    assert.equal(s.workspace.components.length, 2);
    assert.equal(s.workspace.connections.length, 0);

    s = dispatch(s, { type: 'UNDO' });
    assert.equal(s.workspace.components.length, 3);
    assert.equal(s.workspace.connections.length, 2);
    const restoredAmp = s.workspace.components.find((c) => c.id === built.ampId);
    assert.ok(restoredAmp);
    assert.deepEqual(restoredAmp.position, ampBeforeDelete.position);
    assert.deepEqual(restoredAmp.params, ampBeforeDelete.params);
    assert.deepEqual(
      s.workspace.connections.map((c) => c.id).sort(),
      wiresBeforeDelete.map((c) => c.id).sort()
    );

    s = dispatch(s, { type: 'REDO' });
    assert.equal(s.workspace.components.length, 2);
    assert.equal(s.workspace.connections.length, 0);
  });

  it('undoes and redoes connection creation and deletion', () => {
    let s = createInitialStateWithHistory();
    s = dispatch(
      s,
      { type: 'ADD_COMPONENT', definitionType: 'sine-source', position: { x: -160, y: 0 } },
      1_000
    );
    s = dispatch(
      s,
      { type: 'ADD_COMPONENT', definitionType: 'oscilloscope', position: { x: 160, y: 0 } },
      2_000
    );
    const srcId = s.workspace.components[0].id;
    const scopeId = s.workspace.components[1].id;

    s = dispatch(
      s,
      {
        type: 'ADD_CONNECTION',
        connection: {
          sourceComponentId: srcId,
          sourceTerminalId: 'out',
          targetComponentId: scopeId,
          targetTerminalId: 'ch1',
        },
      },
      3_000
    );
    assert.equal(s.workspace.connections.length, 1);
    const wireId = s.workspace.connections[0].id;

    // Undo connection creation
    s = dispatch(s, { type: 'UNDO' });
    assert.equal(s.workspace.connections.length, 0);

    // Redo connection creation
    s = dispatch(s, { type: 'REDO' });
    assert.equal(s.workspace.connections.length, 1);
    assert.equal(s.workspace.connections[0].id, wireId);

    // Delete connection and undo/redo deletion
    s = dispatch(s, { type: 'DELETE_CONNECTION', connectionId: wireId }, 4_000);
    assert.equal(s.workspace.connections.length, 0);

    s = dispatch(s, { type: 'UNDO' });
    assert.equal(s.workspace.connections.length, 1);
    assert.equal(s.workspace.connections[0].id, wireId);

    s = dispatch(s, { type: 'REDO' });
    assert.equal(s.workspace.connections.length, 0);
  });

  it('undoes and redoes parameter changes with time-window coalescing', () => {
    let s = createInitialStateWithHistory();
    s = dispatch(
      s,
      { type: 'ADD_COMPONENT', definitionType: 'sine-source', position: { x: 0, y: 0 } },
      1_000
    );
    const srcId = s.workspace.components[0].id;
    const originalFreq = s.workspace.components[0].params.frequencyHz;

    // Rapid slider scrub within coalesce window -> single history entry
    const base = 5_000;
    s = dispatch(
      s,
      { type: 'UPDATE_COMPONENT_PARAM', componentId: srcId, paramId: 'frequencyHz', value: 120 },
      base
    );
    s = dispatch(
      s,
      { type: 'UPDATE_COMPONENT_PARAM', componentId: srcId, paramId: 'frequencyHz', value: 180 },
      base + 200
    );
    s = dispatch(
      s,
      { type: 'UPDATE_COMPONENT_PARAM', componentId: srcId, paramId: 'frequencyHz', value: 250 },
      base + 400
    );
    assert.equal(s.workspace.components[0].params.frequencyHz, 250);
    assert.equal(s.history.past.length, 2); // add + 1 coalesced param entry

    // Separate edit well after coalesce window -> new history entry
    s = dispatch(
      s,
      { type: 'UPDATE_COMPONENT_PARAM', componentId: srcId, paramId: 'frequencyHz', value: 500 },
      base + DEFAULT_COALESCE_WINDOW_MS + 1_000
    );
    assert.equal(s.history.past.length, 3);

    s = dispatch(s, { type: 'UNDO' });
    assert.equal(s.workspace.components[0].params.frequencyHz, 250);

    s = dispatch(s, { type: 'UNDO' });
    assert.equal(s.workspace.components[0].params.frequencyHz, originalFreq);

    s = dispatch(s, { type: 'REDO' });
    assert.equal(s.workspace.components[0].params.frequencyHz, 250);

    s = dispatch(s, { type: 'REDO' });
    assert.equal(s.workspace.components[0].params.frequencyHz, 500);
  });

  it('undoes and redoes impedance and noise configuration changes', () => {
    const built = buildWiredChain();
    let s = built.state;
    const ampBefore = s.workspace.components.find((c) => c.id === built.ampId)!;
    const origImpedance = ampBefore.impedance ? structuredClone(ampBefore.impedance) : undefined;
    const origNoise = ampBefore.noise ? structuredClone(ampBefore.noise) : undefined;

    s = dispatch(
      s,
      {
        type: 'UPDATE_COMPONENT_IMPEDANCE',
        componentId: built.ampId,
        impedance: { sourceImpedanceOhm: 75, loadImpedanceOhm: 50, portImpedanceOhm: 50 },
      },
      10_000
    );
    s = dispatch(
      s,
      {
        type: 'UPDATE_COMPONENT_NOISE',
        componentId: built.ampId,
        noise: { noiseFigureDb: 4.2, referenceTempK: 300, noiseBandwidthHz: 2000 },
      },
      12_000
    );

    assert.equal(
      s.workspace.components.find((c) => c.id === built.ampId)?.impedance?.sourceImpedanceOhm,
      75
    );
    assert.equal(
      s.workspace.components.find((c) => c.id === built.ampId)?.noise?.noiseFigureDb,
      4.2
    );

    // Undo noise
    s = dispatch(s, { type: 'UNDO' });
    assert.deepEqual(
      s.workspace.components.find((c) => c.id === built.ampId)?.noise,
      origNoise
    );
    assert.equal(
      s.workspace.components.find((c) => c.id === built.ampId)?.impedance?.sourceImpedanceOhm,
      75
    );

    // Undo impedance
    s = dispatch(s, { type: 'UNDO' });
    assert.deepEqual(
      s.workspace.components.find((c) => c.id === built.ampId)?.impedance,
      origImpedance
    );

    // Redo both
    s = dispatch(s, { type: 'REDO' });
    assert.equal(
      s.workspace.components.find((c) => c.id === built.ampId)?.impedance?.sourceImpedanceOhm,
      75
    );
    s = dispatch(s, { type: 'REDO' });
    assert.equal(
      s.workspace.components.find((c) => c.id === built.ampId)?.noise?.noiseFigureDb,
      4.2
    );
  });

  it('coalesces component drag moves into a single undo entry', () => {
    let s = createInitialStateWithHistory();
    s = dispatch(
      s,
      { type: 'ADD_COMPONENT', definitionType: 'gain-stage', position: { x: 0, y: 0 } },
      1_000
    );
    const id = s.workspace.components[0].id;
    const origPos = { ...s.workspace.components[0].position };

    // Simulate pointermove frames during one drag gesture
    s = dispatch(s, { type: 'MOVE_COMPONENT', componentId: id, position: { x: 20, y: 10 }, snap: false }, 2_000);
    s = dispatch(s, { type: 'MOVE_COMPONENT', componentId: id, position: { x: 40, y: 20 }, snap: false }, 2_100);
    s = dispatch(s, { type: 'MOVE_COMPONENT', componentId: id, position: { x: 80, y: 40 }, snap: false }, 2_200);
    s = dispatch(s, { type: 'MOVE_COMPONENT', componentId: id, position: { x: 140, y: 60 }, snap: false }, 2_300);

    assert.equal(s.history.past.length, 2); // add + 1 coalesced move
    assert.deepEqual(s.workspace.components[0].position, { x: 140, y: 60 });

    s = dispatch(s, { type: 'UNDO' });
    assert.deepEqual(s.workspace.components[0].position, origPos);

    s = dispatch(s, { type: 'REDO' });
    assert.deepEqual(s.workspace.components[0].position, { x: 140, y: 60 });
  });

  it('undoes and redoes CLEAR_WORKSPACE restoring full circuit configuration', () => {
    const built = buildWiredChain();
    let s = built.state;
    s = dispatch(
      s,
      {
        type: 'UPDATE_COMPONENT_IMPEDANCE',
        componentId: built.ampId,
        impedance: { sourceImpedanceOhm: 50, loadImpedanceOhm: 75 },
      },
      10_000
    );
    s = dispatch(
      s,
      {
        type: 'UPDATE_COMPONENT_NOISE',
        componentId: built.ampId,
        noise: { noiseFigureDb: 6, referenceTempK: 290, noiseBandwidthHz: 500 },
      },
      11_000
    );
    const snapshotBeforeClear = structuredClone(serializeWorkspaceToSnapshot(s.workspace));

    s = dispatch(s, { type: 'CLEAR_WORKSPACE' }, 12_000);
    assert.equal(s.workspace.components.length, 0);
    assert.equal(s.workspace.connections.length, 0);

    s = dispatch(s, { type: 'UNDO' });
    assert.equal(s.workspace.components.length, 3);
    assert.equal(s.workspace.connections.length, 2);
    assert.equal(
      computeDesignSignature(serializeWorkspaceToSnapshot(s.workspace)),
      computeDesignSignature(snapshotBeforeClear)
    );

    s = dispatch(s, { type: 'REDO' });
    assert.equal(s.workspace.components.length, 0);
    assert.equal(s.workspace.connections.length, 0);
  });

  it('clears the redo branch when a new edit occurs after undo', () => {
    let s = createInitialStateWithHistory();
    s = dispatch(s, { type: 'ADD_COMPONENT', definitionType: 'sine-source', position: { x: 0, y: 0 } }, 1_000);
    s = dispatch(s, { type: 'ADD_COMPONENT', definitionType: 'gain-stage', position: { x: 200, y: 0 } }, 2_000);
    assert.equal(s.workspace.components.length, 2);

    s = dispatch(s, { type: 'UNDO' });
    assert.equal(s.workspace.components.length, 1);
    assert.equal(canRedo(s.history), true);

    // Diverging edit wipes redo stack
    s = dispatch(s, { type: 'ADD_COMPONENT', definitionType: 'lowpass-filter', position: { x: 200, y: 80 } }, 3_000);
    assert.equal(canRedo(s.history), false);
    assert.equal(s.history.future.length, 0);
    assert.equal(s.workspace.components[1].definitionType, 'lowpass-filter');
  });

  it('enforces bounded history limit via FIFO eviction', () => {
    const limit = 50;
    let s = createInitialStateWithHistory(undefined, limit);
    assert.equal(s.history.maxEntries, 50);

    for (let i = 0; i < 65; i += 1) {
      s = dispatch(
        s,
        {
          type: 'ADD_COMPONENT',
          definitionType: 'gain-stage',
          position: { x: i * 10, y: 0 },
        },
        1_000 + i * 2_000
      );
    }

    assert.equal(s.workspace.components.length, 65);
    assert.equal(s.history.past.length, limit);

    let undoCount = 0;
    while (canUndo(s.history)) {
      s = dispatch(s, { type: 'UNDO' });
      undoCount += 1;
    }
    assert.equal(undoCount, limit);
    // Oldest 15 additions were evicted
    assert.equal(s.workspace.components.length, 15);
  });

  it('suppresses no-op updates and invalid actions', () => {
    let s = createInitialStateWithHistory();
    s = dispatch(s, { type: 'ADD_COMPONENT', definitionType: 'sine-source', position: { x: 48, y: 24 } }, 1_000);
    const srcId = s.workspace.components[0].id;
    const actualPos = { ...s.workspace.components[0].position };
    const freq = s.workspace.components[0].params.frequencyHz;
    const initialPastLen = s.history.past.length;

    // Move to exact same position
    s = dispatch(s, { type: 'MOVE_COMPONENT', componentId: srcId, position: actualPos, snap: false }, 2_000);
    // Set param to exact same value
    s = dispatch(s, { type: 'UPDATE_COMPONENT_PARAM', componentId: srcId, paramId: 'frequencyHz', value: freq }, 3_000);
    // Delete nonexistent component/wire
    s = dispatch(s, { type: 'DELETE_COMPONENT', componentId: 'missing-id' }, 4_000);
    s = dispatch(s, { type: 'DELETE_CONNECTION', connectionId: 'missing-wire' }, 5_000);

    assert.equal(s.history.past.length, initialPastLen);
  });

  it('excludes UI, viewport, selection, playback, message, and simulation actions from history', () => {
    const built = buildWiredChain();
    let s = built.state;
    const simResult = runCircuitSimulation(s.workspace.components, s.workspace.connections);
    const pastLenBefore = s.history.past.length;

    const excluded: VirtualLabHistoryAction[] = [
      { type: 'SELECT_COMPONENT', componentId: built.srcId },
      { type: 'SELECT_COMPONENT', componentId: null },
      { type: 'SELECT_CONNECTION', connectionId: s.workspace.connections[0].id },
      {
        type: 'START_CONNECTION',
        draft: {
          sourceComponentId: built.srcId,
          sourceTerminalId: 'out',
        },
      },
      { type: 'CANCEL_CONNECTION' },
      { type: 'SET_VIEWPORT', viewport: { panX: 120, panY: -80, zoom: 1.5 } },
      { type: 'RESET_VIEWPORT' },
      { type: 'SET_OUTPUT_TAB', tab: 'frequency-domain' },
      { type: 'SET_PROBE_NODE', nodeId: built.ampId },
      { type: 'REQUEST_RUN_SIMULATION' },
      { type: 'COMMIT_SIMULATION_RESULT', result: simResult },
      { type: 'RESET_SIMULATION_RUNTIME' },
      { type: 'CLEAR_MESSAGES' },
    ];

    for (const action of excluded) {
      s = dispatch(s, action, 20_000);
    }

    assert.equal(s.history.past.length, pastLenBefore);
    assert.equal(s.history.future.length, 0);
  });

  it('freezes historical snapshots and isolates restored workspace from mutation', () => {
    let s = createInitialStateWithHistory();
    s = dispatch(s, { type: 'ADD_COMPONENT', definitionType: 'sine-source', position: { x: 20, y: 20 } }, 1_000);
    s = dispatch(s, { type: 'MOVE_COMPONENT', componentId: s.workspace.components[0].id, position: { x: 100, y: 60 }, snap: false }, 3_000);

    const frozenEntry = s.history.past[1].snapshot;
    assert.equal(Object.isFrozen(frozenEntry), true);
    assert.equal(Object.isFrozen(frozenEntry.components), true);
    assert.equal(Object.isFrozen(frozenEntry.components[0]), true);
    assert.equal(Object.isFrozen(frozenEntry.components[0].position), true);
    assert.equal(Object.isFrozen(frozenEntry.components[0].params), true);

    assert.throws(() => {
      (frozenEntry.components[0].position as { x: number }).x = 999;
    }, TypeError);

    // Mutate restored workspace copy after undo; redo snapshot must remain intact
    s = dispatch(s, { type: 'UNDO' });
    s.workspace.components[0].position.x = 777;
    s = dispatch(s, { type: 'REDO' });
    assert.equal(s.workspace.components[0].position.x, 100);
  });

  it('supports undo/redo across saved design loading without mutating saved designs or breaking dirty state', () => {
    const built = buildWiredChain();
    const initialSnapshot = serializeWorkspaceToSnapshot(built.state.workspace);
    const saved = createCircuitDesign({
      title: 'Amplifier Chain',
      description: 'Reference design',
      category: 'general',
      snapshot: initialSnapshot,
    });
    assert.equal(saved.ok, true);
    const savedDesign = saved.value!;
    const savedDesignFreezeCopy = structuredClone(savedDesign);
    const savedSignature = computeDesignSignature(savedDesign.snapshot);

    // Start from a workbench with one unrelated block, then load saved design
    let s = createInitialStateWithHistory();
    s = dispatch(s, { type: 'ADD_COMPONENT', definitionType: 'lowpass-filter', position: { x: -48, y: 48 } }, 1_000);
    const prepared = prepareRestoredWorkspace(savedDesign.snapshot);
    s = dispatch(
      s,
      {
        type: 'RESTORE_CIRCUIT_DESIGN',
        title: savedDesign.metadata.title,
        sourceLabel: 'saved design',
        components: prepared.components,
        connections: prepared.connections,
        gridSnapEnabled: prepared.gridSnapEnabled,
        viewport: prepared.viewport,
        nextSequence: prepared.nextSequence,
        nextConnectionSequence: prepared.nextConnectionSequence,
      },
      2_000
    );

    assert.equal(s.workspace.components.length, 3);
    assert.equal(computeDesignSignature(serializeWorkspaceToSnapshot(s.workspace)), savedSignature);

    // Modify loaded design -> dirty state becomes true
    const firstId = s.workspace.components[0].id;
    s = dispatch(
      s,
      { type: 'UPDATE_COMPONENT_PARAM', componentId: firstId, paramId: 'frequencyHz', value: 333 },
      3_000
    );
    assert.notEqual(computeDesignSignature(serializeWorkspaceToSnapshot(s.workspace)), savedSignature);

    // Undo modification -> dirty state clears cleanly
    s = dispatch(s, { type: 'UNDO' });
    assert.equal(computeDesignSignature(serializeWorkspaceToSnapshot(s.workspace)), savedSignature);

    // Undo loading design itself -> restores prior workbench circuit
    s = dispatch(s, { type: 'UNDO' });
    assert.equal(s.workspace.components.length, 1);
    assert.equal(s.workspace.components[0].definitionType, 'lowpass-filter');

    // Redo loading design -> restores saved design again
    s = dispatch(s, { type: 'REDO' });
    assert.equal(s.workspace.components.length, 3);
    assert.equal(computeDesignSignature(serializeWorkspaceToSnapshot(s.workspace)), savedSignature);

    // Original saved design record is completely untouched
    assert.deepEqual(savedDesign, savedDesignFreezeCopy);
  });

  it('invalidates stale simulation results and transient selections on undo and redo', () => {
    const built = buildWiredChain();
    let s = built.state;
    const simResult = runCircuitSimulation(s.workspace.components, s.workspace.connections);
    s = dispatch(s, { type: 'COMMIT_SIMULATION_RESULT', result: simResult });
    s = dispatch(s, { type: 'SELECT_COMPONENT', componentId: built.srcId });
    s = dispatch(s, { type: 'SET_PROBE_NODE', nodeId: built.ampId });
    s = dispatch(s, {
      type: 'START_CONNECTION',
      draft: {
        sourceComponentId: built.srcId,
        sourceTerminalId: 'out',
      },
    });
    assert.ok(s.workspace.simulationResult !== null);

    s = dispatch(s, { type: 'UNDO' });
    assert.equal(s.workspace.simulationResult, null);
    assert.equal(s.workspace.runState, 'idle');
    assert.equal(s.workspace.selectedComponentId, null);
    assert.equal(s.workspace.selectedConnectionId, null);
    assert.equal(s.workspace.pendingConnection, null);
    assert.equal(s.workspace.selectedProbeNodeId, null);

    // Simulate again, then redo -> must also invalidate
    s = dispatch(s, { type: 'REDO' });
    assert.equal(s.workspace.simulationResult, null);
    assert.equal(s.workspace.runState, 'idle');
    assert.equal(s.workspace.selectedComponentId, null);
    assert.equal(s.workspace.pendingConnection, null);
  });

  it('keeps component IDs monotonic and collision-free after undo followed by new additions', () => {
    let s = createInitialStateWithHistory();
    s = dispatch(s, { type: 'ADD_COMPONENT', definitionType: 'gain-stage', position: { x: 0, y: 0 } }, 1_000);
    const firstId = s.workspace.components[0].id;
    s = dispatch(s, { type: 'UNDO' });
    s = dispatch(s, { type: 'ADD_COMPONENT', definitionType: 'gain-stage', position: { x: 20, y: 20 } }, 2_000);
    const secondId = s.workspace.components[0].id;
    assert.notEqual(secondId, firstId);
  });

  it('resolves keyboard shortcuts accurately while protecting editable fields and dialogs', () => {
    const base = { ctrlKey: false, metaKey: false, shiftKey: false, altKey: false };

    assert.equal(resolveHistoryShortcut({ ...base, ctrlKey: true, key: 'z' }), 'undo');
    assert.equal(resolveHistoryShortcut({ ...base, metaKey: true, key: 'Z' }), 'undo');
    assert.equal(resolveHistoryShortcut({ ...base, ctrlKey: true, key: 'y' }), 'redo');
    assert.equal(resolveHistoryShortcut({ ...base, metaKey: true, key: 'y' }), 'redo');
    assert.equal(resolveHistoryShortcut({ ...base, ctrlKey: true, shiftKey: true, key: 'z' }), 'redo');
    assert.equal(resolveHistoryShortcut({ ...base, metaKey: true, shiftKey: true, key: 'Z' }), 'redo');
    assert.equal(resolveHistoryShortcut({ ...base, ctrlKey: true, altKey: true, key: 'z' }), null);
    assert.equal(resolveHistoryShortcut({ ...base, key: 'z' }), null);

    // Editable controls must block shortcuts
    assert.equal(isEditableKeyboardTarget({ tagName: 'INPUT' } as unknown as EventTarget), true);
    assert.equal(isEditableKeyboardTarget({ tagName: 'TEXTAREA' } as unknown as EventTarget), true);
    assert.equal(isEditableKeyboardTarget({ tagName: 'SELECT' } as unknown as EventTarget), true);
    assert.equal(isEditableKeyboardTarget({ isContentEditable: true } as unknown as EventTarget), true);
    assert.equal(
      isEditableKeyboardTarget({
        tagName: 'DIV',
        getAttribute: (name: string) => (name === 'role' ? 'textbox' : null),
      } as unknown as EventTarget),
      true
    );
    assert.equal(
      isEditableKeyboardTarget({
        tagName: 'BUTTON',
        closest: (sel: string) => (sel.includes('dialog') ? {} : null),
      } as unknown as EventTarget),
      true
    );

    assert.equal(
      resolveHistoryShortcut({
        ...base,
        ctrlKey: true,
        key: 'z',
        target: { tagName: 'INPUT' } as unknown as EventTarget,
      }),
      null
    );
  });
});
