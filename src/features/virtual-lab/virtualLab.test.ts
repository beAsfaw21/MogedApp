import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  VIRTUAL_COMPONENT_DEFINITIONS,
  VIRTUAL_LAB_CATEGORIES,
  buildDefaultParams,
  filterComponentDefinitions,
  getComponentDefinition,
  validateComponentParams,
  validateParameterValue,
} from '../../content/virtualLab/componentRegistry.ts';
import {
  WORKBENCH_GRID_SIZE,
  WORKBENCH_MAX_ZOOM,
  WORKBENCH_MIN_ZOOM,
  computeFitViewport,
  computeZoomAtPoint,
  createInitialVirtualLabState,
  screenToWorld,
  snapPositionToGrid,
  validateCandidateConnection,
  virtualLabReducer,
  worldToScreen,
} from './virtualLabState.ts';

describe('Virtual Lab analog component registry', () => {
  it('defines all five categories with valid analog-focused equipment definitions and passing defaults', () => {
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

      // Every default configuration must pass its own validation rules
      const defaults = buildDefaultParams(def);
      const errors = validateComponentParams(def, defaults);
      assert.deepEqual(
        errors,
        {},
        `Default params failed validation for ${def.type}: ${JSON.stringify(errors)}`
      );
    }

    // Domain-specific configurations check (no generic single schema)
    const sine = getComponentDefinition('sine-source')!;
    assert.ok(sine.parameters.some((p) => p.id === 'frequencyHz' && p.unit === 'Hz'));
    assert.ok(sine.parameters.some((p) => p.id === 'amplitudeV' && p.unit === 'V'));

    const am = getComponentDefinition('am-modulator')!;
    assert.ok(am.parameters.some((p) => p.id === 'carrierFreqHz' && p.unit === 'Hz'));
    assert.ok(am.parameters.some((p) => p.id === 'modulationIndex'));

    for (const catId of categoryIds) {
      const count = VIRTUAL_COMPONENT_DEFINITIONS.filter((d) => d.category === catId).length;
      assert.ok(count >= 2, `Category ${catId} must have at least two analog blocks`);
    }
  });

  it('validates numeric bounds, integer constraints, required text patterns, and select options', () => {
    const sine = getComponentDefinition('sine-source')!;
    const freqParam = sine.parameters.find((p) => p.id === 'frequencyHz')!;
    assert.equal(validateParameterValue(freqParam, 50).valid, true);
    assert.equal(validateParameterValue(freqParam, 0).valid, false);
    assert.equal(validateParameterValue(freqParam, 5000).valid, false);
    assert.equal(validateParameterValue(freqParam, Number.NaN).valid, false);

    const lpf = getComponentDefinition('lowpass-filter')!;
    const orderParam = lpf.parameters.find((p) => p.id === 'order')!;
    assert.equal(validateParameterValue(orderParam, 4).valid, true);
    assert.equal(validateParameterValue(orderParam, 3.5).valid, false);

    const awgn = getComponentDefinition('awgn-channel')!;
    const seedParam = awgn.parameters.find((p) => p.id === 'noiseSeed')!;
    assert.equal(validateParameterValue(seedParam, '42').valid, true);
    assert.equal(validateParameterValue(seedParam, '').valid, false);
    assert.equal(validateParameterValue(seedParam, 'abc').valid, false);

    const ssb = getComponentDefinition('ssb-modulator')!;
    const sidebandParam = ssb.parameters.find((p) => p.id === 'sideband')!;
    assert.equal(validateParameterValue(sidebandParam, 'usb').valid, true);
    assert.equal(validateParameterValue(sidebandParam, 'invalid').valid, false);
  });

  it('filters component definitions by search query and category', () => {
    assert.equal(filterComponentDefinitions('', 'all').length, VIRTUAL_COMPONENT_DEFINITIONS.length);
    assert.equal(filterComponentDefinitions('oscilloscope', 'all').length, 1);
    assert.equal(filterComponentDefinitions('awgn', 'channels').length, 1);
    assert.equal(filterComponentDefinitions('awgn', 'sources').length, 0);
    assert.equal(filterComponentDefinitions('ssb', 'modulation')[0]?.type, 'ssb-modulator');
    assert.equal(filterComponentDefinitions('envelope', 'processing')[0]?.type, 'envelope-detector');
    assert.equal(filterComponentDefinitions('band-pass', 'processing')[0]?.type, 'bandpass-filter');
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

  it('places dropped components accurately under zoom and pan with grid snapping', () => {
    const viewport = { panX: -140, panY: 80, zoom: 1.25 };
    const canvasW = 900;
    const canvasH = 600;
    const pointerX = 620;
    const pointerY = 250;

    const world = screenToWorld(pointerX, pointerY, viewport, canvasW, canvasH);
    const def = getComponentDefinition('am-modulator')!;
    const dropPos = snapPositionToGrid(
      {
        x: world.x - def.defaultDimensions.width / 2,
        y: world.y - def.defaultDimensions.height / 2,
      },
      true
    );

    assert.equal(Math.abs(dropPos.x % WORKBENCH_GRID_SIZE), 0);
    assert.equal(Math.abs(dropPos.y % WORKBENCH_GRID_SIZE), 0);

    let state = createInitialVirtualLabState();
    state = virtualLabReducer(state, {
      type: 'ADD_COMPONENT',
      definitionType: 'am-modulator',
      position: dropPos,
    });
    assert.deepEqual(state.components[0].position, dropPos);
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

describe('Virtual Lab workspace reducer and repeated placement integrity', () => {
  it('supports placing every category, repeated identical instances, unique IDs, and unique labels across deletions and clear', () => {
    let state = createInitialVirtualLabState();
    const seenIds = new Set<string>();

    // Place one representative block from each category
    for (const def of VIRTUAL_COMPONENT_DEFINITIONS) {
      state = virtualLabReducer(state, {
        type: 'ADD_COMPONENT',
        definitionType: def.type,
      });
      const added = state.components[state.components.length - 1];
      assert.equal(seenIds.has(added.id), false);
      seenIds.add(added.id);
    }
    assert.equal(state.components.length, VIRTUAL_COMPONENT_DEFINITIONS.length);

    // Clear removes nodes but preserves monotonic sequence so IDs never collide
    state = virtualLabReducer(state, { type: 'CLEAR_WORKSPACE' });
    assert.equal(state.components.length, 0);

    // Place 3 identical sine generators, delete the middle, place a 4th
    state = virtualLabReducer(state, { type: 'ADD_COMPONENT', definitionType: 'sine-source' });
    state = virtualLabReducer(state, { type: 'ADD_COMPONENT', definitionType: 'sine-source' });
    state = virtualLabReducer(state, { type: 'ADD_COMPONENT', definitionType: 'sine-source' });
    const [a, b, c] = state.components;
    assert.equal(seenIds.has(a.id), false);
    assert.notEqual(a.id, b.id);
    assert.notEqual(b.id, c.id);
    assert.equal(new Set(state.components.map((x) => x.displayName)).size, 3);

    state = virtualLabReducer(state, { type: 'DELETE_COMPONENT', componentId: b.id });
    state = virtualLabReducer(state, { type: 'ADD_COMPONENT', definitionType: 'sine-source' });
    assert.equal(state.components.length, 3);
    assert.equal(new Set(state.components.map((x) => x.id)).size, 3);
    assert.equal(new Set(state.components.map((x) => x.displayName)).size, 3);
  });

  it('places, selects, moves (snapped), updates params, renames, duplicates, and deletes components', () => {
    let state = createInitialVirtualLabState();
    state = virtualLabReducer(state, {
      type: 'ADD_COMPONENT',
      definitionType: 'sine-source',
      position: { x: 25, y: 47 },
    });
    const first = state.components[0];
    assert.equal(state.selectedComponentId, first.id);
    assert.equal(first.position.x, WORKBENCH_GRID_SIZE);
    assert.equal(first.position.y, WORKBENCH_GRID_SIZE * 2);

    state = virtualLabReducer(state, {
      type: 'MOVE_COMPONENT',
      componentId: first.id,
      position: { x: 111.4, y: -33.7 },
      snap: false,
    });
    assert.deepEqual(state.components[0].position, { x: 111, y: -34 });

    state = virtualLabReducer(state, {
      type: 'UPDATE_COMPONENT_PARAM',
      componentId: first.id,
      paramId: 'frequencyHz',
      value: 125,
    });
    assert.equal(state.components[0].params.frequencyHz, 125);

    state = virtualLabReducer(state, {
      type: 'RENAME_COMPONENT',
      componentId: first.id,
      displayName: 'Test Tone m(t)',
    });
    assert.equal(state.components[0].displayName, 'Test Tone m(t)');

    state = virtualLabReducer(state, {
      type: 'DUPLICATE_COMPONENT',
      componentId: first.id,
    });
    assert.equal(state.components.length, 2);
    const copy = state.components[1];
    assert.equal(state.selectedComponentId, copy.id);
    assert.equal(copy.params.frequencyHz, 125);

    state = virtualLabReducer(state, {
      type: 'DELETE_COMPONENT',
      componentId: copy.id,
    });
    assert.equal(state.components.length, 1);
    assert.equal(state.selectedComponentId, null);

    const def = getComponentDefinition('sine-source')!;
    const defaultFreq = def.parameters.find((p) => p.id === 'frequencyHz')!.defaultValue;
    state = virtualLabReducer(state, {
      type: 'RESET_COMPONENT_PARAMS',
      componentId: first.id,
    });
    assert.equal(state.components[0].params.frequencyHz, defaultFreq);
  });

  it('executes genuine numerical simulation on Run and invalidates results on parameter changes', () => {
    let state = createInitialVirtualLabState();
    state = virtualLabReducer(state, { type: 'ADD_COMPONENT', definitionType: 'sine-source' });
    const srcId = state.components[0].id;

    state = virtualLabReducer(state, { type: 'REQUEST_RUN_SIMULATION' });
    assert.equal(state.runState, 'idle');
    assert.equal(state.simulationResult?.status, 'ok');
    assert.equal(state.activeOutputTab, 'time-domain');
    const out = state.simulationResult!.nodeOutputs[srcId];
    assert.ok(out, 'Expected node output for sine-source');
    assert.ok(Math.abs(out.measurements.rmsV - Math.SQRT1_2) < 0.02);
    assert.ok(Math.abs(out.measurements.dominantFreqHz - 50) <= out.spectrum.dfHz);

    // Changing a parameter immediately invalidates stale simulation output
    state = virtualLabReducer(state, {
      type: 'UPDATE_COMPONENT_PARAM',
      componentId: srcId,
      paramId: 'frequencyHz',
      value: 100,
    });
    assert.equal(state.simulationResult, null);
  });

  it('resets viewport and parameters on RESET_WORKSPACE and validates future connections', () => {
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
    assert.equal(state.components[0].params.snrDb, 18);
    assert.deepEqual(state.viewport, { panX: 0, panY: 0, zoom: 1 });

    state = virtualLabReducer(state, { type: 'ADD_COMPONENT', definitionType: 'am-modulator' });
    state = virtualLabReducer(state, { type: 'ADD_COMPONENT', definitionType: 'sine-source' });
    const awgn = state.components[0];
    const am = state.components[1];
    const src = state.components[2];

    assert.equal(
      validateCandidateConnection(state, {
        sourceComponentId: src.id,
        sourceTerminalId: 'out',
        targetComponentId: am.id,
        targetTerminalId: 'message-in',
      }).valid,
      true
    );

    assert.equal(
      validateCandidateConnection(state, {
        sourceComponentId: am.id,
        sourceTerminalId: 'rf-out',
        targetComponentId: am.id,
        targetTerminalId: 'message-in',
      }).valid,
      false
    );

    assert.equal(
      validateCandidateConnection(state, {
        sourceComponentId: am.id,
        sourceTerminalId: 'message-in',
        targetComponentId: awgn.id,
        targetTerminalId: 'out',
      }).valid,
      false
    );
  });
});
