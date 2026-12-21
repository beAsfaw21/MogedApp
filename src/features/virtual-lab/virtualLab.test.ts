import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  VIRTUAL_COMPONENT_DEFINITIONS,
  VIRTUAL_LAB_CATEGORIES,
  filterComponentDefinitions,
  getComponentDefinition,
} from '../../content/virtualLab/componentRegistry.ts';
import {
  WORKBENCH_GRID_SIZE,
  WORKBENCH_MAX_ZOOM,
  WORKBENCH_MIN_ZOOM,
  computeFitViewport,
  computeZoomAtPoint,
  createInitialVirtualLabState,
  screenToWorld,
  validateCandidateConnection,
  virtualLabReducer,
  worldToScreen,
} from './virtualLabState.ts';

describe('Virtual Lab component registry', () => {
  it('defines all five required communication equipment categories with unique components', () => {
    const categoryIds = VIRTUAL_LAB_CATEGORIES.map((c) => c.id);
    assert.deepEqual(categoryIds, [
      'sources',
      'modulation',
      'processing',
      'channels',
      'measurement',
    ]);

    const seenTypes = new Set<string>();
    for (const def of VIRTUAL_COMPONENT_DEFINITIONS) {
      assert.equal(seenTypes.has(def.type), false, `Duplicate component type: ${def.type}`);
      seenTypes.add(def.type);
      assert.ok(def.terminals.length >= 1, `${def.type} should declare at least one terminal`);
      assert.ok(def.parameters.length >= 1, `${def.type} should declare at least one parameter`);
      assert.ok(def.defaultDimensions.width > 0 && def.defaultDimensions.height > 0);
    }

    for (const catId of categoryIds) {
      const count = VIRTUAL_COMPONENT_DEFINITIONS.filter((d) => d.category === catId).length;
      assert.ok(count >= 1, `Category ${catId} must have at least one representative block`);
    }
  });

  it('filters component definitions by search query and category', () => {
    assert.equal(filterComponentDefinitions('', 'all').length, VIRTUAL_COMPONENT_DEFINITIONS.length);
    assert.equal(filterComponentDefinitions('oscilloscope', 'all').length, 1);
    assert.equal(filterComponentDefinitions('awgn', 'channels').length, 1);
    assert.equal(filterComponentDefinitions('awgn', 'sources').length, 0);
    assert.equal(filterComponentDefinitions('am', 'modulation')[0]?.type, 'am-modulator');
  });
});

describe('Virtual Lab coordinate transforms and viewport helpers', () => {
  it('round-trips screenToWorld and worldToScreen accurately across pan and zoom', () => {
    const viewport = { panX: 120, panY: -45, zoom: 1.5 };
    const w = 1000;
    const h = 600;
    const world = screenToWorld(640, 290, viewport, w, h);
    const screen = worldToScreen(world.x, world.y, viewport, w, h);

    assert.ok(Math.abs(screen.x - 640) < 1e-6);
    assert.ok(Math.abs(screen.y - 290) < 1e-6);
  });

  it('keeps anchor world point stationary during zoom-at-point and clamps bounds', () => {
    const initial = { panX: 20, panY: -10, zoom: 1.0 };
    const anchorX = 320;
    const anchorY = 180;
    const w = 960;
    const h = 540;

    const before = screenToWorld(anchorX, anchorY, initial, w, h);
    const zoomed = computeZoomAtPoint(initial, 1.6, anchorX, anchorY, w, h);
    const after = screenToWorld(anchorX, anchorY, zoomed, w, h);

    assert.ok(Math.abs(before.x - after.x) < 1.0);
    assert.ok(Math.abs(before.y - after.y) < 1.0);

    assert.equal(computeZoomAtPoint(initial, 10, anchorX, anchorY, w, h).zoom, WORKBENCH_MAX_ZOOM);
    assert.equal(computeZoomAtPoint(initial, 0.05, anchorX, anchorY, w, h).zoom, WORKBENCH_MIN_ZOOM);
  });

  it('frames placed components sensibly with computeFitViewport', () => {
    let state = createInitialVirtualLabState();
    state = virtualLabReducer(state, {
      type: 'ADD_COMPONENT',
      definitionType: 'sine-source',
      position: { x: -300, y: -120 },
    });
    state = virtualLabReducer(state, {
      type: 'ADD_COMPONENT',
      definitionType: 'oscilloscope',
      position: { x: 300, y: 120 },
    });

    const fit = computeFitViewport(state.components, 800, 500);
    assert.ok(fit.zoom >= WORKBENCH_MIN_ZOOM && fit.zoom <= WORKBENCH_MAX_ZOOM);
  });
});

describe('Virtual Lab workspace reducer and interactions', () => {
  it('places, selects, moves (snapped), updates params, renames, duplicates, and deletes components', () => {
    let state = createInitialVirtualLabState();
    assert.equal(state.components.length, 0);
    assert.equal(state.selectedComponentId, null);

    // Place signal generator
    state = virtualLabReducer(state, {
      type: 'ADD_COMPONENT',
      definitionType: 'sine-source',
      position: { x: 25, y: 47 },
    });
    assert.equal(state.components.length, 1);
    const first = state.components[0];
    assert.equal(state.selectedComponentId, first.id);
    assert.equal(first.position.x, WORKBENCH_GRID_SIZE);
    assert.equal(first.position.y, WORKBENCH_GRID_SIZE * 2);

    // Move without snap
    state = virtualLabReducer(state, {
      type: 'MOVE_COMPONENT',
      componentId: first.id,
      position: { x: 111.4, y: -33.7 },
      snap: false,
    });
    assert.deepEqual(state.components[0].position, { x: 111, y: -34 });

    // Update parameter
    state = virtualLabReducer(state, {
      type: 'UPDATE_COMPONENT_PARAM',
      componentId: first.id,
      paramId: 'frequencyHz',
      value: 125,
    });
    assert.equal(state.components[0].params.frequencyHz, 125);

    // Rename
    state = virtualLabReducer(state, {
      type: 'RENAME_COMPONENT',
      componentId: first.id,
      displayName: 'Test Tone m(t)',
    });
    assert.equal(state.components[0].displayName, 'Test Tone m(t)');

    // Duplicate selects the new copy and preserves params
    state = virtualLabReducer(state, {
      type: 'DUPLICATE_COMPONENT',
      componentId: first.id,
    });
    assert.equal(state.components.length, 2);
    const copy = state.components[1];
    assert.equal(state.selectedComponentId, copy.id);
    assert.equal(copy.params.frequencyHz, 125);

    // Delete selected copy clears selection
    state = virtualLabReducer(state, {
      type: 'DELETE_COMPONENT',
      componentId: copy.id,
    });
    assert.equal(state.components.length, 1);
    assert.equal(state.selectedComponentId, null);

    // Reset component params restores definition defaults
    const def = getComponentDefinition('sine-source')!;
    const defaultFreq = def.parameters.find((p) => p.id === 'frequencyHz')!.defaultValue;
    state = virtualLabReducer(state, {
      type: 'RESET_COMPONENT_PARAMS',
      componentId: first.id,
    });
    assert.equal(state.components[0].params.frequencyHz, defaultFreq);
  });

  it('keeps Run honest by logging a warning message instead of pretending to simulate', () => {
    let state = createInitialVirtualLabState();
    state = virtualLabReducer(state, { type: 'ADD_COMPONENT', definitionType: 'sine-source' });
    const prevCount = state.messages.length;

    state = virtualLabReducer(state, { type: 'REQUEST_RUN_SIMULATION' });
    assert.equal(state.runState, 'idle');
    assert.equal(state.activeOutputTab, 'messages');
    assert.equal(state.messages.length, prevCount + 1);
    assert.equal(state.messages[0].severity, 'warning');
    assert.match(state.messages[0].title, /not yet connected/i);
  });

  it('resets viewport and parameters on RESET_WORKSPACE and removes all components on CLEAR_WORKSPACE', () => {
    let state = createInitialVirtualLabState();
    state = virtualLabReducer(state, { type: 'ADD_COMPONENT', definitionType: 'awgn-channel' });
    const id = state.components[0].id;
    state = virtualLabReducer(state, {
      type: 'UPDATE_COMPONENT_PARAM',
      componentId: id,
      paramId: 'snrDb',
      value: 5,
    });
    state = virtualLabReducer(state, {
      type: 'SET_VIEWPORT',
      viewport: { panX: 150, panY: -90, zoom: 1.4 },
    });

    state = virtualLabReducer(state, { type: 'RESET_WORKSPACE' });
    assert.equal(state.components.length, 1);
    assert.equal(state.components[0].params.snrDb, 18);
    assert.deepEqual(state.viewport, { panX: 0, panY: 0, zoom: 1 });

    state = virtualLabReducer(state, { type: 'CLEAR_WORKSPACE' });
    assert.equal(state.components.length, 0);
    assert.equal(state.selectedComponentId, null);
    assert.equal(state.connections.length, 0);
  });

  it('validates candidate connections for future circuit wiring', () => {
    let state = createInitialVirtualLabState();
    state = virtualLabReducer(state, { type: 'ADD_COMPONENT', definitionType: 'sine-source' });
    state = virtualLabReducer(state, { type: 'ADD_COMPONENT', definitionType: 'am-modulator' });
    const src = state.components[0];
    const mod = state.components[1];

    // Valid output -> input
    assert.equal(
      validateCandidateConnection(state, {
        sourceComponentId: src.id,
        sourceTerminalId: 'out',
        targetComponentId: mod.id,
        targetTerminalId: 'message-in',
      }).valid,
      true
    );

    // Self-loop rejected
    assert.equal(
      validateCandidateConnection(state, {
        sourceComponentId: mod.id,
        sourceTerminalId: 'rf-out',
        targetComponentId: mod.id,
        targetTerminalId: 'message-in',
      }).valid,
      false
    );

    // Wrong direction rejected
    assert.equal(
      validateCandidateConnection(state, {
        sourceComponentId: mod.id,
        sourceTerminalId: 'message-in',
        targetComponentId: src.id,
        targetTerminalId: 'out',
      }).valid,
      false
    );

    // Duplicate connection rejected
    state = {
      ...state,
      connections: [
        {
          id: 'conn-1',
          sourceComponentId: src.id,
          sourceTerminalId: 'out',
          targetComponentId: mod.id,
          targetTerminalId: 'message-in',
        },
      ],
    };
    assert.equal(
      validateCandidateConnection(state, {
        sourceComponentId: src.id,
        sourceTerminalId: 'out',
        targetComponentId: mod.id,
        targetTerminalId: 'message-in',
      }).valid,
      false
    );
  });
});
