import type { VirtualLabSimulationResult } from '../../types/virtualLabSimulation';

/**
 * Explicit lifecycle states for Virtual Lab simulation output.
 * Distinguishes every state cleanly without duplicating simulation solver data.
 */
export type SimulationLifecyclePhase =
  | 'never-run'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'stale'
  | 'reset';

export interface DeriveLifecyclePhaseInput {
  displayResult: VirtualLabSimulationResult | null;
  isUpdating: boolean;
  isStale: boolean;
  errorMessage: string | null;
  wasExplicitlyReset: boolean;
}

export function deriveSimulationLifecyclePhase(
  input: DeriveLifecyclePhaseInput
): SimulationLifecyclePhase {
  if (input.isUpdating) {
    return 'running';
  }
  if (input.errorMessage || input.displayResult?.status === 'error') {
    return 'failed';
  }
  if (input.displayResult?.status === 'ok' && input.isStale) {
    return 'stale';
  }
  if (input.displayResult?.status === 'ok') {
    return 'succeeded';
  }
  if (input.wasExplicitlyReset) {
    return 'reset';
  }
  return 'never-run';
}

export type OutputBannerKind = 'none' | 'error' | 'stale' | 'reset';

export interface ResolveOutputVisibilityInput {
  phase: SimulationLifecyclePhase;
  hasEverSucceeded: boolean;
  outputExpandedPreference: boolean;
  userManuallyOpened: boolean;
  isRfToolsOpen: boolean;
}

export interface OutputPanelVisibilityDecision {
  /** Whether the OutputPanel region is mounted and shown at all. */
  visible: boolean;
  /** Whether the OutputPanel body drawer is expanded (vs. slim header bar). */
  expanded: boolean;
  /** Whether valid historical plots should be suppressed (e.g. failed or reset). */
  suppressPlots: boolean;
  /** Contextual banner to display inside OutputPanel. */
  bannerKind: OutputBannerKind;
}

/**
 * Workspace-first OutputPanel visibility policy:
 * - Before any valid simulation succeeds (and without error/reset/manual RF open),
 *   keep the OutputPanel hidden so the circuit workspace gets maximum space.
 * - First valid simulation automatically reveals and expands results.
 * - Subsequent valid simulations respect the user's collapse preference.
 * - Failed simulations reveal an accessible diagnostic alert and never show stale plots as current.
 * - Explicit resets show a clear reset notice instead of silently vanishing or showing stale results.
 */
export function resolveOutputPanelVisibility(
  input: ResolveOutputVisibilityInput
): OutputPanelVisibilityDecision {
  const manualOverride = input.userManuallyOpened || input.isRfToolsOpen;

  switch (input.phase) {
    case 'never-run':
      if (manualOverride) {
        return {
          visible: true,
          expanded: input.outputExpandedPreference,
          suppressPlots: true,
          bannerKind: 'none',
        };
      }
      return {
        visible: false,
        expanded: false,
        suppressPlots: true,
        bannerKind: 'none',
      };

    case 'running':
      if (input.hasEverSucceeded || manualOverride) {
        return {
          visible: true,
          expanded: input.outputExpandedPreference,
          suppressPlots: false,
          bannerKind: 'none',
        };
      }
      return {
        visible: false,
        expanded: false,
        suppressPlots: true,
        bannerKind: 'none',
      };

    case 'failed':
      return {
        visible: true,
        expanded: true,
        suppressPlots: true,
        bannerKind: 'error',
      };

    case 'stale':
      return {
        visible: true,
        expanded: input.outputExpandedPreference,
        suppressPlots: false,
        bannerKind: 'stale',
      };

    case 'reset':
      return {
        visible: true,
        expanded: manualOverride ? input.outputExpandedPreference : false,
        suppressPlots: true,
        bannerKind: 'reset',
      };

    case 'succeeded':
    default:
      return {
        visible: true,
        expanded: input.outputExpandedPreference,
        suppressPlots: false,
        bannerKind: 'none',
      };
  }
}
