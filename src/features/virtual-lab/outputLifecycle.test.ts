import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  deriveSimulationLifecyclePhase,
  resolveOutputPanelVisibility,
} from './outputLifecycle.ts';
import type { VirtualLabSimulationResult } from '../../types/virtualLabSimulation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '../..');

const okResult: VirtualLabSimulationResult = {
  status: 'ok',
  executedAt: 1000,
  topologySignature: 'sig-1',
  executionOrder: ['n1'],
  elapsedMs: 1.2,
  config: {
    sampleRateHz: 8192,
    sampleCount: 1024,
    durationSec: 0.125,
    nyquistHz: 4096,
    dfHz: 8,
  },
  nodeOrder: ['n1'],
  nodeOutputs: {},
  diagnostics: [],
};

const errorResult: VirtualLabSimulationResult = {
  status: 'error',
  executedAt: 2000,
  topologySignature: 'sig-err',
  executionOrder: [],
  elapsedMs: 0.4,
  config: okResult.config,
  nodeOrder: [],
  nodeOutputs: {},
  diagnostics: [],
};

describe('Virtual Lab OutputPanel lifecycle & workspace-first policy', () => {
  it('derives all six lifecycle phases cleanly without duplicating solver state', () => {
    assert.equal(
      deriveSimulationLifecyclePhase({
        displayResult: null,
        isUpdating: false,
        isStale: false,
        errorMessage: null,
        wasExplicitlyReset: false,
      }),
      'never-run'
    );

    assert.equal(
      deriveSimulationLifecyclePhase({
        displayResult: null,
        isUpdating: true,
        isStale: false,
        errorMessage: null,
        wasExplicitlyReset: false,
      }),
      'running'
    );

    assert.equal(
      deriveSimulationLifecyclePhase({
        displayResult: okResult,
        isUpdating: false,
        isStale: false,
        errorMessage: null,
        wasExplicitlyReset: false,
      }),
      'succeeded'
    );

    assert.equal(
      deriveSimulationLifecyclePhase({
        displayResult: okResult,
        isUpdating: false,
        isStale: false,
        errorMessage: 'Open input detected',
        wasExplicitlyReset: false,
      }),
      'failed'
    );

    assert.equal(
      deriveSimulationLifecyclePhase({
        displayResult: errorResult,
        isUpdating: false,
        isStale: false,
        errorMessage: null,
        wasExplicitlyReset: false,
      }),
      'failed'
    );

    assert.equal(
      deriveSimulationLifecyclePhase({
        displayResult: okResult,
        isUpdating: false,
        isStale: true,
        errorMessage: null,
        wasExplicitlyReset: false,
      }),
      'stale'
    );

    assert.equal(
      deriveSimulationLifecyclePhase({
        displayResult: null,
        isUpdating: false,
        isStale: false,
        errorMessage: null,
        wasExplicitlyReset: true,
      }),
      'reset'
    );
  });

  it('keeps OutputPanel hidden on initial never-run load unless RF tools or panel is manually opened', () => {
    const initial = resolveOutputPanelVisibility({
      phase: 'never-run',
      hasEverSucceeded: false,
      outputExpandedPreference: true,
      userManuallyOpened: false,
      isRfToolsOpen: false,
    });
    assert.deepEqual(initial, {
      visible: false,
      expanded: false,
      suppressPlots: true,
      bannerKind: 'none',
    });

    const manualRf = resolveOutputPanelVisibility({
      phase: 'never-run',
      hasEverSucceeded: false,
      outputExpandedPreference: true,
      userManuallyOpened: false,
      isRfToolsOpen: true,
    });
    assert.deepEqual(manualRf, {
      visible: true,
      expanded: true,
      suppressPlots: true,
      bannerKind: 'none',
    });
  });

  it('keeps OutputPanel hidden during first running pass when never succeeded and not manually opened', () => {
    const firstRun = resolveOutputPanelVisibility({
      phase: 'running',
      hasEverSucceeded: false,
      outputExpandedPreference: true,
      userManuallyOpened: false,
      isRfToolsOpen: false,
    });
    assert.equal(firstRun.visible, false);

    const laterRun = resolveOutputPanelVisibility({
      phase: 'running',
      hasEverSucceeded: true,
      outputExpandedPreference: true,
      userManuallyOpened: false,
      isRfToolsOpen: false,
    });
    assert.equal(laterRun.visible, true);
    assert.equal(laterRun.expanded, true);
    assert.equal(laterRun.suppressPlots, false);
  });

  it('respects deliberate user collapse on subsequent successes while preserving visibility', () => {
    const collapsedSuccess = resolveOutputPanelVisibility({
      phase: 'succeeded',
      hasEverSucceeded: true,
      outputExpandedPreference: false,
      userManuallyOpened: false,
      isRfToolsOpen: false,
    });
    assert.deepEqual(collapsedSuccess, {
      visible: true,
      expanded: false,
      suppressPlots: false,
      bannerKind: 'none',
    });
  });

  it('always reveals expanded error alert on failure and suppresses stale plots', () => {
    const failedWhileCollapsed = resolveOutputPanelVisibility({
      phase: 'failed',
      hasEverSucceeded: true,
      outputExpandedPreference: false,
      userManuallyOpened: false,
      isRfToolsOpen: false,
    });
    assert.deepEqual(failedWhileCollapsed, {
      visible: true,
      expanded: true,
      suppressPlots: true,
      bannerKind: 'error',
    });
  });

  it('keeps stale results visible with explicit stale banner and shows slim bar on explicit reset', () => {
    const stale = resolveOutputPanelVisibility({
      phase: 'stale',
      hasEverSucceeded: true,
      outputExpandedPreference: true,
      userManuallyOpened: false,
      isRfToolsOpen: false,
    });
    assert.deepEqual(stale, {
      visible: true,
      expanded: true,
      suppressPlots: false,
      bannerKind: 'stale',
    });

    const reset = resolveOutputPanelVisibility({
      phase: 'reset',
      hasEverSucceeded: true,
      outputExpandedPreference: true,
      userManuallyOpened: false,
      isRfToolsOpen: false,
    });
    assert.deepEqual(reset, {
      visible: true,
      expanded: false,
      suppressPlots: true,
      bannerKind: 'reset',
    });
  });

  it('enforces accessible workspace-first intro copy, non-duplicative checklist, and explicit reset/error banners in source', () => {
    const canvasSrc = readFileSync(path.join(root, 'components/virtual-lab/WorkbenchCanvas.tsx'), 'utf8');
    const outputSrc = readFileSync(path.join(root, 'components/virtual-lab/OutputPanel.tsx'), 'utf8');
    const viewSrc = readFileSync(path.join(root, 'features/virtual-lab/VirtualLabView.tsx'), 'utf8');
    const toolbarSrc = readFileSync(path.join(root, 'components/virtual-lab/ExperimentToolbar.tsx'), 'utf8');

    // Dismissible workspace-first intro
    assert.ok(canvasSrc.includes('Build your first communication circuit'));
    assert.ok(canvasSrc.includes('Place components from the Equipment Library, connect them, configure their parameters, and run your simulation.'));
    assert.ok(canvasSrc.includes('Place → Connect → Configure → Run'));
    assert.ok(canvasSrc.includes('Need guidance?'));
    assert.ok(canvasSrc.includes('aria-label="Dismiss introduction"'));

    // OutputPanel lifecycle UI
    assert.ok(outputSrc.includes('Simulation was reset and results were cleared.'));
    assert.ok(outputSrc.includes('Out of date — circuit changed since the last simulation run.'));
    assert.ok(outputSrc.includes('role="alert"'));
    assert.ok(outputSrc.includes('!suppressPlots'));

    // Standalone RF tools accessible prior to simulation
    assert.ok(toolbarSrc.includes('RF Tools'));
    assert.ok(toolbarSrc.includes('onToggleRfTools'));
    assert.ok(viewSrc.includes('outputVisibility.visible &&'));
    assert.ok(viewSrc.includes('handleToggleRfTools'));
    assert.ok(viewSrc.includes('state.components.length > 0 || showChecklistOnEmpty'));
  });
});
