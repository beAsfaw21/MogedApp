import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BUILT_IN_CIRCUIT_TEMPLATES } from '../../content/virtualLab/templates/circuitTemplates.ts';
import {
  CIRCUIT_DESIGN_EXPORT_FORMAT,
  CIRCUIT_DESIGN_SCHEMA_VERSION,
  CIRCUIT_DESIGN_STORAGE_BACKUP_KEY,
  CIRCUIT_DESIGN_STORAGE_KEY,
  MAX_DESIGN_IMPORT_BYTES,
} from '../../types/virtualLabDesigns.ts';
import { EXPERIMENTS_STORAGE_KEY } from './experimentEngine.ts';
import {
  computeDesignSignature,
  createCircuitDesign,
  deleteCircuitDesign,
  duplicateCircuitDesign,
  ensureUniqueImportedTitle,
  filterAndSortDesigns,
  instantiateTemplateAsCopy,
  loadDesignsStore,
  prepareRestoredWorkspace,
  saveDesignsStore,
  serializeDesignForExport,
  serializeWorkspaceToSnapshot,
  updateCircuitDesign,
  validateCircuitDesign,
  validateCircuitDesignImport,
  validateCircuitDesignSnapshot,
  type StorageLike,
} from './designEngine.ts';
import { runCircuitSimulation } from './numericalEngine.ts';
import {
  createInitialVirtualLabState,
  virtualLabReducer,
} from './virtualLabState.ts';

function createMemoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

function buildSampleWorkspaceState() {
  let state = createInitialVirtualLabState();
  state = virtualLabReducer(state, {
    type: 'ADD_COMPONENT',
    definitionType: 'sine-source',
    position: { x: -240, y: 0 },
  });
  const srcId = state.components[0].id;
  state = virtualLabReducer(state, {
    type: 'UPDATE_COMPONENT_PARAM',
    componentId: srcId,
    paramId: 'frequencyHz',
    value: 75,
  });
  state = virtualLabReducer(state, {
    type: 'UPDATE_COMPONENT_IMPEDANCE',
    componentId: srcId,
    impedance: { sourceImpedanceOhm: 50 },
  });

  state = virtualLabReducer(state, {
    type: 'ADD_COMPONENT',
    definitionType: 'gain-stage',
    position: { x: 0, y: 0 },
  });
  const ampId = state.components[1].id;
  state = virtualLabReducer(state, {
    type: 'UPDATE_COMPONENT_PARAM',
    componentId: ampId,
    paramId: 'gainDb',
    value: 12,
  });
  state = virtualLabReducer(state, {
    type: 'UPDATE_COMPONENT_IMPEDANCE',
    componentId: ampId,
    impedance: { sourceImpedanceOhm: 50, loadImpedanceOhm: 50, portImpedanceOhm: 50 },
  });
  state = virtualLabReducer(state, {
    type: 'UPDATE_COMPONENT_NOISE',
    componentId: ampId,
    noise: { noiseFigureDb: 3.5, referenceTempK: 290, noiseBandwidthHz: 1000 },
  });

  state = virtualLabReducer(state, {
    type: 'ADD_COMPONENT',
    definitionType: 'oscilloscope',
    position: { x: 240, y: 0 },
  });
  const scopeId = state.components[2].id;
  state = virtualLabReducer(state, {
    type: 'UPDATE_COMPONENT_IMPEDANCE',
    componentId: scopeId,
    impedance: { loadImpedanceOhm: 50, referenceImpedanceOhm: 50 },
  });

  state = virtualLabReducer(state, {
    type: 'ADD_CONNECTION',
    connection: {
      sourceComponentId: srcId,
      sourceTerminalId: 'out',
      targetComponentId: ampId,
      targetTerminalId: 'in',
    },
  });
  state = virtualLabReducer(state, {
    type: 'ADD_CONNECTION',
    connection: {
      sourceComponentId: ampId,
      sourceTerminalId: 'out',
      targetComponentId: scopeId,
      targetTerminalId: 'ch1',
    },
  });
  state = virtualLabReducer(state, {
    type: 'REQUEST_RUN_SIMULATION',
  });

  return state;
}

describe('Circuit design serialization, CRUD, and unsaved-changes detection', () => {
  it('serializes only persistent circuit state and excludes transient runtime fields', () => {
    const state = buildSampleWorkspaceState();
    assert.ok(state.simulationResult !== null, 'Precondition: simulation ran');
    assert.ok(state.messages.length > 0, 'Precondition: messages populated');

    const snapshot = serializeWorkspaceToSnapshot(state);
    const rawKeys = Object.keys(snapshot);
    assert.deepEqual(rawKeys.sort(), ['components', 'connections', 'workspace']);
    assert.equal('simulationResult' in snapshot, false);
    assert.equal('messages' in snapshot, false);
    assert.equal('selectedComponentId' in snapshot, false);
    assert.equal('pendingConnection' in snapshot, false);
    assert.equal(snapshot.components.length, 3);
    assert.equal(snapshot.connections.length, 2);

    // Preserves impedance and noise configs
    const amp = snapshot.components.find((c) => c.definitionType === 'gain-stage')!;
    assert.deepEqual(amp.impedance, {
      sourceImpedanceOhm: 50,
      loadImpedanceOhm: 50,
      portImpedanceOhm: 50,
    });
    assert.deepEqual(amp.noise, {
      noiseFigureDb: 3.5,
      referenceTempK: 290,
      noiseBandwidthHz: 1000,
    });
  });

  it('supports create, update, rename, duplicate, and delete operations', () => {
    const snapshot = serializeWorkspaceToSnapshot(buildSampleWorkspaceState());

    const created = createCircuitDesign({
      title: 'My LNA Chain',
      description: 'First pass',
      category: 'receiver-chains',
      snapshot,
      now: '2026-01-01T10:00:00.000Z',
    });
    assert.equal(created.ok, true);
    const d1 = created.value!;
    assert.equal(d1.metadata.schemaVersion, CIRCUIT_DESIGN_SCHEMA_VERSION);
    assert.equal(d1.metadata.componentCount, 3);
    assert.equal(d1.metadata.connectionCount, 2);

    const updated = updateCircuitDesign(d1, {
      title: 'My LNA Chain v2',
      description: 'Updated description',
      category: 'filtering',
      now: '2026-01-02T10:00:00.000Z',
    });
    assert.equal(updated.ok, true);
    assert.equal(updated.value!.metadata.id, d1.metadata.id);
    assert.equal(updated.value!.metadata.title, 'My LNA Chain v2');
    assert.equal(updated.value!.metadata.description, 'Updated description');
    assert.equal(updated.value!.metadata.createdAt, '2026-01-01T10:00:00.000Z');
    assert.equal(updated.value!.metadata.updatedAt, '2026-01-02T10:00:00.000Z');

    const copy = duplicateCircuitDesign(updated.value!, [updated.value!], '2026-01-03T10:00:00.000Z');
    assert.notEqual(copy.metadata.id, updated.value!.metadata.id);
    assert.equal(copy.metadata.title, 'My LNA Chain v2 (Copy)');
    assert.equal(copy.snapshot.components.length, 3);
    assert.equal(copy.snapshot.connections.length, 2);

    // Ensure duplicate remapped internal IDs while keeping valid references
    const checkCopy = validateCircuitDesign(copy);
    assert.equal(checkCopy.valid, true);

    const afterDelete = deleteCircuitDesign([updated.value!, copy], d1.metadata.id);
    assert.equal(afterDelete.length, 1);
    assert.equal(afterDelete[0].metadata.id, copy.metadata.id);
  });

  it('detects unsaved structural edits while ignoring viewport pan/zoom', () => {
    const state = buildSampleWorkspaceState();
    const baseSig = computeDesignSignature(serializeWorkspaceToSnapshot(state));

    // Pan/zoom should NOT mark a saved circuit dirty
    const panned = virtualLabReducer(state, {
      type: 'SET_VIEWPORT',
      viewport: { panX: 120, panY: -80, zoom: 1.5 },
    });
    assert.equal(computeDesignSignature(serializeWorkspaceToSnapshot(panned)), baseSig);

    // Changing a parameter MUST mark dirty
    const editedParam = virtualLabReducer(state, {
      type: 'UPDATE_COMPONENT_PARAM',
      componentId: state.components[0].id,
      paramId: 'frequencyHz',
      value: 120,
    });
    assert.notEqual(computeDesignSignature(serializeWorkspaceToSnapshot(editedParam)), baseSig);

    // Changing impedance or noise MUST mark dirty
    const editedNoise = virtualLabReducer(state, {
      type: 'UPDATE_COMPONENT_NOISE',
      componentId: state.components[1].id,
      noise: { noiseFigureDb: 5.0 },
    });
    assert.notEqual(computeDesignSignature(serializeWorkspaceToSnapshot(editedNoise)), baseSig);
  });

  it('filters by query and category and sorts by recently modified and alphabetically', () => {
    const snap = serializeWorkspaceToSnapshot(buildSampleWorkspaceState());
    const a = createCircuitDesign({
      title: 'Zebra AM Rig',
      description: 'Envelope detector test',
      category: 'amplitude-modulation',
      snapshot: snap,
      now: '2026-01-05T00:00:00.000Z',
    }).value!;
    const b = createCircuitDesign({
      title: 'Alpha Noise Test',
      description: 'AWGN channel check',
      category: 'noise-and-channels',
      snapshot: snap,
      now: '2026-01-01T00:00:00.000Z',
    }).value!;
    const c = createCircuitDesign({
      title: 'Middle Filter',
      description: 'Butterworth envelope study',
      category: 'filtering',
      snapshot: snap,
      now: '2026-01-03T00:00:00.000Z',
    }).value!;

    const recent = filterAndSortDesigns([b, c, a], {
      query: '',
      category: 'all',
      sortBy: 'recent',
    });
    assert.deepEqual(
      recent.map((d) => d.metadata.title),
      ['Zebra AM Rig', 'Middle Filter', 'Alpha Noise Test']
    );

    const alpha = filterAndSortDesigns([a, b, c], {
      query: '',
      category: 'all',
      sortBy: 'alpha',
    });
    assert.deepEqual(
      alpha.map((d) => d.metadata.title),
      ['Alpha Noise Test', 'Middle Filter', 'Zebra AM Rig']
    );

    const filteredCat = filterAndSortDesigns([a, b, c], {
      query: '',
      category: 'noise-and-channels',
      sortBy: 'recent',
    });
    assert.equal(filteredCat.length, 1);
    assert.equal(filteredCat[0].metadata.title, 'Alpha Noise Test');

    const searchDesc = filterAndSortDesigns([a, b, c], {
      query: 'envelope',
      category: 'all',
      sortBy: 'alpha',
    });
    assert.deepEqual(
      searchDesc.map((d) => d.metadata.title),
      ['Middle Filter', 'Zebra AM Rig']
    );
  });
});

describe('Circuit design strict validation and import/export security', () => {
  it('rejects unsupported schema versions, unknown components, and unknown parameters', () => {
    const base = createCircuitDesign({
      title: 'Valid Base',
      category: 'general',
      snapshot: serializeWorkspaceToSnapshot(buildSampleWorkspaceState()),
    }).value!;

    const badVersion = {
      ...base,
      metadata: { ...base.metadata, schemaVersion: 99 },
    };
    const resVersion = validateCircuitDesign(badVersion);
    assert.equal(resVersion.valid, false);
    assert.ok(resVersion.issues.some((i) => i.code === 'unsupported-schema-version'));

    const unknownComp = {
      ...base.snapshot,
      components: [
        {
          id: 'mystery-1',
          definitionType: 'qpsk-demodulator',
          displayName: 'Unsupported Digital Block',
          position: { x: 0, y: 0 },
          dimensions: { width: 176, height: 88 },
          params: {},
        },
      ],
      connections: [],
    };
    const resComp = validateCircuitDesignSnapshot(unknownComp);
    assert.equal(resComp.valid, false);
    assert.ok(resComp.issues.some((i) => i.code === 'unknown-component-type'));

    const badParam = structuredClone(base.snapshot);
    badParam.components[0].params.frequencyHz = 999999; // exceeds 1000 Hz limit
    const resParam = validateCircuitDesignSnapshot(badParam);
    assert.equal(resParam.valid, false);
    assert.ok(resParam.issues.some((i) => i.code === 'invalid-parameter'));

    const unknownParam = structuredClone(base.snapshot);
    unknownParam.components[0].params.injectedMaliciousKey = 'payload';
    const resUnknownParam = validateCircuitDesignSnapshot(unknownParam);
    assert.equal(resUnknownParam.valid, false);
    assert.ok(resUnknownParam.issues.some((i) => i.code === 'unknown-parameter'));
  });

  it('rejects invalid connections, domain mismatches, and terminal capacity overflow', () => {
    const badConn = {
      components: [
        {
          id: 's1',
          definitionType: 'sine-source',
          displayName: 'Sine 1',
          position: { x: 0, y: 0 },
          dimensions: { width: 176, height: 88 },
          params: { frequencyHz: 50, amplitudeV: 1, phaseDeg: 0, dcOffsetV: 0 },
        },
        {
          id: 's2',
          definitionType: 'sine-source',
          displayName: 'Sine 2',
          position: { x: 0, y: 120 },
          dimensions: { width: 176, height: 88 },
          params: { frequencyHz: 60, amplitudeV: 1, phaseDeg: 0, dcOffsetV: 0 },
        },
        {
          id: 'bpf1',
          definitionType: 'bandpass-filter',
          displayName: 'BPF',
          position: { x: 240, y: 0 },
          dimensions: { width: 176, height: 88 },
          params: { centerFreqHz: 1000, bandwidthHz: 300, order: 4 },
        },
        {
          id: 'sc1',
          definitionType: 'oscilloscope',
          displayName: 'Scope',
          position: { x: 480, y: 0 },
          dimensions: { width: 184, height: 104 },
          params: { timebaseMsPerDiv: 5, verticalVPerDiv: 1, triggerMode: 'rising' },
        },
      ],
      connections: [
        // Incompatible domain: baseband -> passband
        {
          id: 'c1',
          sourceComponentId: 's1',
          sourceTerminalId: 'out',
          targetComponentId: 'bpf1',
          targetTerminalId: 'in',
          signalDomain: 'baseband',
        },
        // Valid first driver on scope CH1
        {
          id: 'c2',
          sourceComponentId: 's1',
          sourceTerminalId: 'out',
          targetComponentId: 'sc1',
          targetTerminalId: 'ch1',
          signalDomain: 'baseband',
        },
        // Exceeds input capacity (maxConnections = 1) on scope CH1
        {
          id: 'c3',
          sourceComponentId: 's2',
          sourceTerminalId: 'out',
          targetComponentId: 'sc1',
          targetTerminalId: 'ch1',
          signalDomain: 'baseband',
        },
        // Dangling endpoint
        {
          id: 'c4',
          sourceComponentId: 's1',
          sourceTerminalId: 'out',
          targetComponentId: 'nonexistent',
          targetTerminalId: 'in',
          signalDomain: 'baseband',
        },
      ],
      workspace: { gridSnapEnabled: true },
    };

    const res = validateCircuitDesignSnapshot(badConn);
    assert.equal(res.valid, false);
    const connErrors = res.issues.filter((i) => i.code === 'invalid-connection');
    assert.equal(connErrors.length, 3);
  });

  it('rejects unsupported impedance and negative noise figure values', () => {
    const snap = serializeWorkspaceToSnapshot(buildSampleWorkspaceState());
    // gain-stage supports noiseFigureDb, negative should fail
    snap.components[1].noise = { noiseFigureDb: -2 };
    const negNf = validateCircuitDesignSnapshot(snap);
    assert.equal(negNf.valid, false);
    assert.ok(negNf.issues.some((i) => i.code === 'invalid-noise'));

    // sine-source does NOT support noise configuration
    const snap2 = serializeWorkspaceToSnapshot(buildSampleWorkspaceState());
    snap2.components[0].noise = { noiseFigureDb: 3 };
    const unsupNoise = validateCircuitDesignSnapshot(snap2);
    assert.equal(unsupNoise.valid, false);
    assert.ok(unsupNoise.issues.some((i) => i.code === 'unsupported-noise'));

    // zero resistance impedance should fail
    const snap3 = serializeWorkspaceToSnapshot(buildSampleWorkspaceState());
    snap3.components[0].impedance = { sourceImpedanceOhm: 0 };
    const zeroR = validateCircuitDesignSnapshot(snap3);
    assert.equal(zeroR.valid, false);
    assert.ok(zeroR.issues.some((i) => i.code === 'invalid-impedance'));
  });

  it('round-trips JSON export/import cleanly with fresh remapped internal IDs', () => {
    const original = createCircuitDesign({
      title: 'Portable Chain',
      description: 'Exported circuit',
      category: 'receiver-chains',
      snapshot: serializeWorkspaceToSnapshot(buildSampleWorkspaceState()),
    }).value!;

    const json = serializeDesignForExport(original, '2026-02-01T00:00:00.000Z');
    const parsed = JSON.parse(json);
    assert.equal(parsed.format, CIRCUIT_DESIGN_EXPORT_FORMAT);
    assert.equal(parsed.schemaVersion, CIRCUIT_DESIGN_SCHEMA_VERSION);

    const imported = validateCircuitDesignImport(json);
    assert.equal(imported.valid, true);
    assert.ok(imported.sanitizedDesign);
    assert.notEqual(imported.sanitizedDesign!.metadata.id, original.metadata.id);
    assert.equal(imported.sanitizedDesign!.metadata.title, 'Portable Chain');
    assert.equal(imported.sanitizedDesign!.snapshot.components.length, 3);
    assert.equal(imported.sanitizedDesign!.snapshot.connections.length, 2);

    // Preserves impedance & noise through export/import
    const amp = imported.sanitizedDesign!.snapshot.components.find(
      (c) => c.definitionType === 'gain-stage'
    )!;
    assert.equal(amp.impedance?.loadImpedanceOhm, 50);
    assert.equal(amp.noise?.noiseFigureDb, 3.5);

    // Title collision avoidance guarantees import never overwrites
    const safeTitle = ensureUniqueImportedTitle('Portable Chain', [original]);
    assert.equal(safeTitle, 'Portable Chain (Imported)');
  });

  it('rejects malformed JSON, oversized files, and unrecognized formats safely', () => {
    const badJson = validateCircuitDesignImport('{ not valid json');
    assert.equal(badJson.valid, false);
    assert.equal(badJson.issues[0].code, 'invalid-json');

    const tooLarge = validateCircuitDesignImport('{}', MAX_DESIGN_IMPORT_BYTES + 10);
    assert.equal(tooLarge.valid, false);
    assert.equal(tooLarge.issues[0].code, 'file-too-large');

    const wrongFormat = validateCircuitDesignImport(
      JSON.stringify({ format: 'other-app', schemaVersion: 1, design: {} })
    );
    assert.equal(wrongFormat.valid, false);
    assert.equal(wrongFormat.issues[0].code, 'invalid-format');
  });
});

describe('Workspace restoration and browser-local storage safety', () => {
  it('clears stale simulation results and transient selections on RESTORE_CIRCUIT_DESIGN', () => {
    const populated = buildSampleWorkspaceState();
    assert.ok(populated.simulationResult !== null);

    const saved = createCircuitDesign({
      title: 'Restore Target',
      category: 'receiver-chains',
      snapshot: serializeWorkspaceToSnapshot(populated),
    }).value!;

    // Mutate state with transient selections & pending draft
    const dirtyState = {
      ...populated,
      selectedComponentId: populated.components[0].id,
      selectedConnectionId: populated.connections[0].id,
      pendingConnection: { sourceComponentId: populated.components[0].id, sourceTerminalId: 'out' },
    };

    const prepared = prepareRestoredWorkspace(saved.snapshot);
    const restored = virtualLabReducer(dirtyState, {
      type: 'RESTORE_CIRCUIT_DESIGN',
      title: saved.metadata.title,
      sourceLabel: 'saved design',
      ...prepared,
    });

    assert.equal(restored.simulationResult, null);
    assert.equal(restored.selectedComponentId, null);
    assert.equal(restored.selectedConnectionId, null);
    assert.equal(restored.pendingConnection, null);
    assert.equal(restored.selectedProbeNodeId, null);
    assert.equal(restored.runState, 'idle');
    assert.equal(restored.components.length, 3);
    assert.equal(restored.connections.length, 2);

    // Subsequent ADD_COMPONENT must produce non-colliding IDs
    const afterAdd = virtualLabReducer(restored, {
      type: 'ADD_COMPONENT',
      definitionType: 'sine-source',
    });
    assert.equal(new Set(afterAdd.components.map((c) => c.id)).size, 4);

    // Restored circuit must re-simulate cleanly
    const rerun = virtualLabReducer(restored, { type: 'REQUEST_RUN_SIMULATION' });
    assert.equal(rerun.simulationResult?.status, 'ok');
  });

  it('handles persistence independently of guided experiments, quota errors, unavailable storage, and backups', () => {
    const storage = createMemoryStorage();
    storage.setItem(EXPERIMENTS_STORAGE_KEY, '{"version":1,"records":{"exp-01":{"status":"completed"}}}');

    const design = createCircuitDesign({
      title: 'Stored Design',
      category: 'signal-generation',
      snapshot: serializeWorkspaceToSnapshot(buildSampleWorkspaceState()),
    }).value!;

    const saveRes = saveDesignsStore({ version: 1, designs: [design] }, storage);
    assert.equal(saveRes.ok, true);
    assert.ok(storage.data.has(CIRCUIT_DESIGN_STORAGE_KEY));
    // Guided experiments record untouched
    assert.equal(
      storage.getItem(EXPERIMENTS_STORAGE_KEY),
      '{"version":1,"records":{"exp-01":{"status":"completed"}}}'
    );

    const loadRes = loadDesignsStore(storage);
    assert.equal(loadRes.ok, true);
    assert.equal(loadRes.value!.designs.length, 1);

    // Unavailable storage
    const unavailSave = saveDesignsStore({ version: 1, designs: [design] }, null);
    assert.equal(unavailSave.ok, false);
    assert.equal(unavailSave.errorCode, 'unavailable');
    const unavailLoad = loadDesignsStore(null);
    assert.equal(unavailLoad.ok, false);
    assert.equal(unavailLoad.errorCode, 'unavailable');

    // Quota error
    const quotaStorage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        const err = new Error('Quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      },
    };
    const quotaRes = saveDesignsStore({ version: 1, designs: [design] }, quotaStorage);
    assert.equal(quotaRes.ok, false);
    assert.equal(quotaRes.errorCode, 'quota-exceeded');

    // Malformed stored data is backed up before fallback
    const corruptStorage = createMemoryStorage();
    corruptStorage.setItem(CIRCUIT_DESIGN_STORAGE_KEY, '{broken');
    const corruptLoad = loadDesignsStore(corruptStorage);
    assert.equal(corruptLoad.ok, false);
    assert.equal(corruptLoad.errorCode, 'malformed');
    assert.equal(corruptStorage.getItem(CIRCUIT_DESIGN_STORAGE_BACKUP_KEY), '{broken');
  });
});

describe('Built-in analog circuit templates integrity', () => {
  it('validates and numerically simulates all 8 built-in templates cleanly', () => {
    assert.equal(BUILT_IN_CIRCUIT_TEMPLATES.length, 8);
    const seenIds = new Set<string>();

    for (const tpl of BUILT_IN_CIRCUIT_TEMPLATES) {
      assert.equal(seenIds.has(tpl.id), false, `Duplicate template id: ${tpl.id}`);
      seenIds.add(tpl.id);
      assert.ok(tpl.title.length > 0);
      assert.ok(tpl.learningObjective.length > 0);
      assert.ok(tpl.expectedBehavior.length > 0);
      assert.ok(tpl.suggestedMeasurements.length >= 2);

      // Must pass strict snapshot validation with zero errors
      const check = validateCircuitDesignSnapshot(tpl.snapshot);
      assert.equal(
        check.valid,
        true,
        `Template ${tpl.id} failed validation: ${JSON.stringify(check.issues)}`
      );
      const errorIssues = check.issues.filter((i) => i.severity === 'error');
      assert.equal(errorIssues.length, 0);

      // Editable copy must not mutate built-in template data
      const copy = instantiateTemplateAsCopy(tpl);
      const origName = tpl.snapshot.components[0].displayName;
      copy.components[0].displayName = 'Student Modified Name';
      assert.equal(tpl.snapshot.components[0].displayName, origName);

      // Must execute cleanly through the real numerical solver
      const prepared = prepareRestoredWorkspace(copy);
      const sim = runCircuitSimulation(prepared.components, prepared.connections);
      assert.equal(
        sim.status,
        'ok',
        `Template ${tpl.id} failed numerical simulation: ${JSON.stringify(sim.diagnostics)}`
      );
    }
  });
});
