import { useEffect, useState } from 'react';
import { Footer } from './components/layout/Footer';
import { Navbar, type AppRoute } from './components/layout/Navbar';
import {
  getExperimentByApplicationId,
  isValidExperimentId,
} from './content/experiments/experimentRegistry';
import { getChapterById } from './content/registry/curriculumRegistry';
import { ApplicationsView } from './features/applications/ApplicationsView';
import { ArchitectureDocsView } from './features/architecture/ArchitectureDocsView';
import { AssessmentsView } from './features/assessments/AssessmentsView';
import { HomeView } from './features/home/HomeView';
import {
  InteractiveLabView,
  type ExternalLabPresetPayload,
} from './features/lab/InteractiveLabView';
import { ChaptersDirectory } from './features/learning/ChaptersDirectory';
import { ChapterWorkspace } from './features/learning/ChapterWorkspace';
import { MediaLabView, type SharedUploadedMediaState } from './features/media-lab/MediaLabView';
import { ResourcesView } from './features/resources/ResourcesView';
import { TradeoffLabView } from './features/tradeoffs/TradeoffLabView';
import type { EngineeringApplication } from './types/curriculum';
import type { ApplicationExperimentId } from './types/experiments';

const STORAGE_COMPLETED_KEY = 'mogedlab_completed_topics_v1';
const STORAGE_RECENT_KEY = 'mogedlab_recent_topic_v1';

const PATH_TO_ROUTE: Record<string, AppRoute> = {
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

interface ParsedUrlState {
  route: AppRoute;
  experimentId: ApplicationExperimentId | null;
  unknownExperimentId: string | null;
  chapterId?: string;
  topicId?: string;
  tradeoffId?: string;
}

function parseUrlLocation(): ParsedUrlState {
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
  if (params.get('autostart') === '1' || expParam !== null) {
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

  return {
    route,
    experimentId,
    unknownExperimentId,
    chapterId: params.get('chapter') ?? undefined,
    topicId: params.get('topic') ?? undefined,
    tradeoffId: params.get('tradeoff') ?? undefined,
  };
}

function buildUrlForNavigation(
  route: AppRoute,
  options?: {
    chapterId?: string;
    topicId?: string;
    tradeoffId?: string;
    experimentId?: ApplicationExperimentId | null;
  }
): string {
  if (route === 'home') return '/';
  if (route === 'laboratory') {
    return options?.experimentId
      ? `/laboratory?experiment=${encodeURIComponent(options.experimentId)}`
      : '/laboratory';
  }
  if (route === 'chapter-detail' && options?.chapterId) {
    const p = new URLSearchParams({ chapter: options.chapterId });
    if (options.topicId) p.set('topic', options.topicId);
    return `/chapter-detail?${p.toString()}`;
  }
  if (route === 'tradeoffs' && options?.tradeoffId) {
    return `/tradeoffs?tradeoff=${encodeURIComponent(options.tradeoffId)}`;
  }
  return `/${route}`;
}

export default function App() {
  const [initialUrlState] = useState<ParsedUrlState>(() => parseUrlLocation());

  const [activeRoute, setActiveRoute] = useState<AppRoute>(initialUrlState.route);
  const [activeExperimentId, setActiveExperimentId] = useState<ApplicationExperimentId | null>(
    initialUrlState.experimentId
  );
  const [unknownExperimentId, setUnknownExperimentId] = useState<string | null>(
    initialUrlState.unknownExperimentId
  );
  const [experimentLaunchNonce, setExperimentLaunchNonce] = useState<number>(0);

  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    initialUrlState.chapterId ?? 'dc-ch1'
  );
  const [selectedTopicId, setSelectedTopicId] = useState<string | undefined>(
    initialUrlState.topicId
  );
  const [selectedTradeoffId, setSelectedTradeoffId] = useState<string | undefined>(
    initialUrlState.tradeoffId
  );
  const [externalLabPreset, setExternalLabPreset] =
    useState<ExternalLabPresetPayload | null>(null);
  const [sharedMedia, setSharedMedia] = useState<SharedUploadedMediaState>({
    mediaKind: 'audio',
    file: null,
    metadata: null,
    audioAsset: null,
    videoAsset: null,
  });

  const [completedTopicIds, setCompletedTopicIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_COMPLETED_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [recentTopicTitle, setRecentTopicTitle] = useState<string | undefined>(() => {
    try {
      return localStorage.getItem(STORAGE_RECENT_KEY) ?? undefined;
    } catch {
      return undefined;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_COMPLETED_KEY, JSON.stringify(completedTopicIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [completedTopicIds]);

  // Sync browser Back/Forward history navigation
  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseUrlLocation();
      setActiveRoute(parsed.route);
      setActiveExperimentId(parsed.experimentId);
      setUnknownExperimentId(parsed.unknownExperimentId);
      if (parsed.chapterId) setSelectedChapterId(parsed.chapterId);
      setSelectedTopicId(parsed.topicId);
      if (parsed.tradeoffId) setSelectedTradeoffId(parsed.tradeoffId);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleNavigate = (
    route: AppRoute,
    options?: {
      chapterId?: string;
      topicId?: string;
      tradeoffId?: string;
      experimentId?: ApplicationExperimentId | null;
    }
  ) => {
    if (options?.chapterId) {
      setSelectedChapterId(options.chapterId);
      const ch = getChapterById(options.chapterId);
      const topic = options.topicId
        ? ch?.topics.find((t) => t.id === options.topicId)
        : ch?.topics[0];
      if (topic) {
        setRecentTopicTitle(topic.title);
        try {
          localStorage.setItem(STORAGE_RECENT_KEY, topic.title);
        } catch {
          // Ignore storage error
        }
      }
    }
    setSelectedTopicId(options?.topicId);
    if (options?.tradeoffId) {
      setSelectedTradeoffId(options.tradeoffId);
    }

    const nextExperimentId =
      route === 'laboratory' ? (options?.experimentId ?? null) : null;
    setActiveExperimentId(nextExperimentId);
    setUnknownExperimentId(null);
    setActiveRoute(route);

    const targetUrl = buildUrlForNavigation(route, {
      ...options,
      experimentId: nextExperimentId,
    });
    if (typeof window !== 'undefined') {
      const current = `${window.location.pathname}${window.location.search}`;
      if (current !== targetUrl) {
        window.history.pushState(null, '', targetUrl);
      }
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSimulateApplication = (app: EngineeringApplication) => {
    const resolvedExp =
      (app.experimentId && isValidExperimentId(app.experimentId)
        ? app.experimentId
        : getExperimentByApplicationId(app.id)?.experimentId) ?? null;

    if (resolvedExp) {
      setExperimentLaunchNonce((n) => n + 1);
      handleNavigate('laboratory', { experimentId: resolvedExp });
      return;
    }

    if (app.labPreset) {
      setExternalLabPreset({
        nonce: Date.now(),
        sourceAppTitle: app.title,
        preset: app.labPreset,
      });
    }
    handleNavigate('laboratory');
  };

  const handleSelectExperiment = (expId: ApplicationExperimentId) => {
    setExperimentLaunchNonce((n) => n + 1);
    handleNavigate('laboratory', { experimentId: expId });
  };

  const handleToggleTopicComplete = (topicId: string) => {
    setCompletedTopicIds((prev) =>
      prev.includes(topicId) ? prev.filter((id) => id !== topicId) : [...prev, topicId]
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#060913] text-slate-100">
      <Navbar activeRoute={activeRoute} onNavigate={handleNavigate} />

      <div className="flex-1">
        {activeRoute === 'home' && (
          <HomeView onNavigate={handleNavigate} recentTopicTitle={recentTopicTitle} />
        )}
        {activeRoute === 'chapters' && (
          <ChaptersDirectory
            onNavigate={handleNavigate}
            completedTopicIds={completedTopicIds}
          />
        )}
        {activeRoute === 'chapter-detail' && (
          <ChapterWorkspace
            chapterId={selectedChapterId}
            initialTopicId={selectedTopicId}
            onNavigate={handleNavigate}
            completedTopicIds={completedTopicIds}
            onToggleTopicComplete={handleToggleTopicComplete}
          />
        )}
        {activeRoute === 'laboratory' && (
          <InteractiveLabView
            externalPreset={externalLabPreset}
            activeExperimentId={activeExperimentId}
            unknownExperimentId={unknownExperimentId}
            experimentLaunchNonce={experimentLaunchNonce}
            onSelectExperiment={handleSelectExperiment}
            onExitExperiment={() => handleNavigate('laboratory', { experimentId: null })}
            onBackToApplications={() => handleNavigate('applications')}
            onDismissUnknownExperiment={() => setUnknownExperimentId(null)}
            onNavigate={handleNavigate}
          />
        )}
        {activeRoute === 'media-lab' && (
          <MediaLabView
            sharedMedia={sharedMedia}
            onUpdateSharedMedia={setSharedMedia}
            onNavigate={handleNavigate}
          />
        )}
        {activeRoute === 'tradeoffs' && (
          <TradeoffLabView
            initialTradeoffId={selectedTradeoffId}
            sharedMedia={sharedMedia}
            onNavigate={handleNavigate}
          />
        )}
        {activeRoute === 'applications' && (
          <ApplicationsView
            onNavigate={handleNavigate}
            onSimulateApplication={handleSimulateApplication}
          />
        )}
        {activeRoute === 'resources' && <ResourcesView />}
        {activeRoute === 'assessments' && <AssessmentsView />}
        {activeRoute === 'architecture' && (
          <ArchitectureDocsView onNavigate={handleNavigate} />
        )}
      </div>

      <Footer onNavigate={handleNavigate} />
    </div>
  );
}
