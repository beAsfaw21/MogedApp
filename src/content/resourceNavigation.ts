import type { AppRoute } from '../components/layout/Navbar';
import type { ExternalLabPresetPayload } from '../features/lab/InteractiveLabView';
import type {
  FormulaReferenceItem,
  GlossaryTerm,
  ResourceLabTarget,
  ResourceLessonTarget,
} from '../types/curriculum';
import type { ApplicationExperimentId } from '../types/experiments';
import { formulaReferenceItems, getFormulaById, getGlossaryTermById, glossaryTerms } from './resources';

export interface NavigateOptions {
  chapterId?: string;
  topicId?: string;
  sectionId?: string;
  tradeoffId?: string;
  experimentId?: ApplicationExperimentId | null;
  labPresetKey?: string;
  resourceId?: string;
}

export type NavigateFn = (route: AppRoute, options?: NavigateOptions) => void;

/**
 * Resolves any ResourceLessonTarget to an exact contextual chapter/topic/section navigation call.
 */
export function openLessonTarget(onNavigate: NavigateFn, target: ResourceLessonTarget): void {
  onNavigate('chapter-detail', {
    chapterId: target.chapterId,
    topicId: target.topicId,
    sectionId: target.sectionId,
  });
}

/**
 * Resolves any ResourceLabTarget (either an application experiment with parameter overrides
 * or a General Signal Lab preset) to a URL-persistent laboratory navigation call.
 */
export function openLabTarget(
  onNavigate: NavigateFn,
  target: ResourceLabTarget,
  sourceResourceId: string
): void {
  if (target.mode === 'experiment') {
    onNavigate('laboratory', {
      experimentId: target.experimentId,
      resourceId: sourceResourceId,
    });
    return;
  }

  onNavigate('laboratory', {
    experimentId: null,
    labPresetKey: target.presetKey,
    resourceId: sourceResourceId,
  });
}

/**
 * Looks up a ResourceLabTarget by resource ID (formula or glossary term) or by labPresetKey
 * so direct page refreshes and browser Back/Forward navigation restore exact lab parameters.
 */
export function resolveLabConfigFromUrl(params: {
  resourceId?: string | null;
  labPresetKey?: string | null;
}): {
  experimentOverrides?: Record<string, unknown>;
  externalPreset?: ExternalLabPresetPayload | null;
} {
  const { resourceId, labPresetKey } = params;

  const matchedResource: FormulaReferenceItem | GlossaryTerm | undefined =
    (resourceId ? getFormulaById(resourceId) ?? getGlossaryTermById(resourceId) : undefined) ??
    (labPresetKey
      ? formulaReferenceItems.find(
          (f) => f.labTarget.mode === 'general-lab' && f.labTarget.presetKey === labPresetKey
        ) ??
        glossaryTerms.find(
          (g) => g.labTarget.mode === 'general-lab' && g.labTarget.presetKey === labPresetKey
        )
      : undefined);

  if (!matchedResource) {
    return {};
  }

  if (matchedResource.labTarget.mode === 'experiment') {
    return {
      experimentOverrides: matchedResource.labTarget.experimentOverrides,
      externalPreset: null,
    };
  }

  return {
    externalPreset: {
      nonce: Date.now(),
      sourceAppTitle: matchedResource.labTarget.label,
      preset: matchedResource.labTarget.labPreset,
    },
  };
}
