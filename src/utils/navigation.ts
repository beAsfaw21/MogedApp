import type { AppRoute } from '../components/layout/Navbar';
import { isValidExperimentId } from '../content/experiments/experimentRegistry';
import type { GeneralSignalLabPresetId, ResourceLabLaunchConfig } from '../types/curriculum';
import type { ApplicationExperimentId } from '../types/experiments';

export type ResourceHubTab = 'equations' | 'explorer' | 'glossary' | 'library';

export interface AppNavigationOptions {
  chapterId?: string;
  topicId?: string;
  sectionId?: string;
  tradeoffId?: string;
  experimentId?: ApplicationExperimentId | null;
  presetId?: GeneralSignalLabPresetId;
  resourceId?: string;
  resourceTab?: ResourceHubTab;
  formulaId?: string;
  glossaryId?: string;
}

export type AppNavigateFn = (route: AppRoute, options?: AppNavigationOptions) => void;

export interface ParsedUrlState {
  route: AppRoute;
  experimentId: ApplicationExperimentId | null;
  unknownExperimentId: string | null;
  presetId?: GeneralSignalLabPresetId;
  resourceId?: string;
  chapterId?: string;
  topicId?: string;
  sectionId?: string;
  tradeoffId?: string;
  resourceTab?: ResourceHubTab;
  formulaId?: string;
  glossaryId?: string;
}

export const PATH_TO_ROUTE: Record<string, AppRoute> = {
  '/': 'home',
  '/chapters': 'chapters',
  '/chapter-detail': 'chapter-detail',
  '/laboratory': 'laboratory',
  '/media-lab': 'media-lab',
  '/tradeoffs': 'tradeoffs',
  '/applications': 'applications',
  '/resources': 'resources',
  '/assessments': 'assessments',
  '/architecture': 'architecture',
};

const VALID_SIGNAL_PRESETS = new Set<GeneralSignalLabPresetId>([
  'am-linear',
  'am-overmod',
  'ssb-usb',
  'dsb-phase-err',
  'wbfm',
  'pm-phase',
  'gibbs-square',
  'low-snr',
]);

const VALID_RESOURCE_TABS = new Set<ResourceHubTab>([
  'equations',
  'explorer',
  'glossary',
  'library',
]);

export function parseUrlLocation(): ParsedUrlState {
  if (typeof window === 'undefined') {
    return { route: 'home', experimentId: null, unknownExperimentId: null };
  }

  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);

  let route: AppRoute = PATH_TO_ROUTE[pathname] ?? 'home';
  const queryRoute = params.get('route') as AppRoute | null;
  if (queryRoute && Object.values(PATH_TO_ROUTE).includes(queryRoute)) {
    route = queryRoute;
  }

  const expParam = params.get('experiment');
  const presetParam = params.get('preset');
  if (params.get('autostart') === '1' || expParam !== null || presetParam !== null) {
    route = 'laboratory';
  }

  let experimentId: ApplicationExperimentId | null = null;
  let unknownExperimentId: string | null = null;

  if (route === 'laboratory' && expParam) {
    if (isValidExperimentId(expParam)) {
      experimentId = expParam;
    } else {
      unknownExperimentId = expParam;
    }
  }

  const presetId =
    route === 'laboratory' && presetParam && VALID_SIGNAL_PRESETS.has(presetParam as GeneralSignalLabPresetId)
      ? (presetParam as GeneralSignalLabPresetId)
      : undefined;

  const rawTab = params.get('tab');
  const resourceTab =
    rawTab && VALID_RESOURCE_TABS.has(rawTab as ResourceHubTab)
      ? (rawTab as ResourceHubTab)
      : undefined;

  return {
    route,
    experimentId,
    unknownExperimentId,
    presetId,
    resourceId: params.get('resource') ?? undefined,
    chapterId: params.get('chapter') ?? undefined,
    topicId: params.get('topic') ?? undefined,
    sectionId: params.get('section') ?? undefined,
    tradeoffId: params.get('tradeoff') ?? undefined,
    resourceTab,
    formulaId: params.get('formula') ?? undefined,
    glossaryId: params.get('term') ?? undefined,
  };
}

export function buildUrlForNavigation(
  route: AppRoute,
  options?: AppNavigationOptions
): string {
  if (route === 'home') return '/';

  if (route === 'laboratory') {
    const p = new URLSearchParams();
    if (options?.experimentId) {
      p.set('experiment', options.experimentId);
    } else if (options?.presetId) {
      p.set('preset', options.presetId);
    }
    if (options?.resourceId) {
      p.set('resource', options.resourceId);
    }
    const qs = p.toString();
    return qs ? `/laboratory?${qs}` : '/laboratory';
  }

  if (route === 'chapter-detail' && options?.chapterId) {
    const p = new URLSearchParams({ chapter: options.chapterId });
    if (options.topicId) p.set('topic', options.topicId);
    if (options.sectionId) p.set('section', options.sectionId);
    return `/chapter-detail?${p.toString()}`;
  }

  if (route === 'tradeoffs' && options?.tradeoffId) {
    return `/tradeoffs?tradeoff=${encodeURIComponent(options.tradeoffId)}`;
  }

  if (route === 'resources') {
    const p = new URLSearchParams();
    if (options?.resourceTab) p.set('tab', options.resourceTab);
    if (options?.formulaId) p.set('formula', options.formulaId);
    if (options?.glossaryId) p.set('term', options.glossaryId);
    const qs = p.toString();
    return qs ? `/resources?${qs}` : '/resources';
  }

  return `/${route}`;
}

export function navigateToLesson(
  onNavigate: AppNavigateFn,
  target: { chapterId: string; topicId?: string; sectionId?: string }
): void {
  onNavigate('chapter-detail', {
    chapterId: target.chapterId,
    topicId: target.topicId,
    sectionId: target.sectionId,
  });
}

export function navigateToLabFromResource(
  onNavigate: AppNavigateFn,
  resourceId: string,
  labLaunch: ResourceLabLaunchConfig
): void {
  if (labLaunch.mode === 'experiment') {
    onNavigate('laboratory', {
      experimentId: labLaunch.experimentId,
      resourceId,
    });
    return;
  }

  onNavigate('laboratory', {
    experimentId: null,
    presetId: labLaunch.presetId,
    resourceId,
  });
}

export function navigateToTradeoff(
  onNavigate: AppNavigateFn,
  tradeoffId: string
): void {
  onNavigate('tradeoffs', { tradeoffId });
}

export function navigateToResourceItem(
  onNavigate: AppNavigateFn,
  target: {
    resourceTab?: ResourceHubTab;
    formulaId?: string;
    glossaryId?: string;
  }
): void {
  onNavigate('resources', target);
}
