import { useEffect, useState } from 'react';
import { Footer } from './components/layout/Footer';
import { MobileBottomNav, Navbar, type AppRoute } from './components/layout/Navbar';
import {
  getExperimentByApplicationId,
  isValidExperimentId,
} from './content/experiments/experimentRegistry';
import { getChapterById, getChaptersByStatus } from './content/registry/curriculumRegistry';
import { ApplicationsView } from './features/applications/ApplicationsView';
import { ArchitectureDocsView } from './features/architecture/ArchitectureDocsView';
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
import { VirtualLabView } from './features/virtual-lab/VirtualLabView';
import {
  exitWorkspaceFullscreen,
  requestWorkspaceFullscreen,
} from './features/virtual-lab/workspaceLayout';
import { resolveLabConfigFromUrl, type NavigateOptions } from './content/resourceNavigation';
import { useIsMobile } from './hooks/useIsMobile';
import { MobileAppShell } from './mobile/MobileAppShell';
import { MobileExploreView } from './mobile/MobileExploreView';
import { MobileHomeView } from './mobile/MobileHomeView';
import { MobileLabView } from './mobile/MobileLabView';
import { MobileLearnView } from './mobile/MobileLearnView';
import { MobileMediaView } from './mobile/MobileMediaView';
import { scrollToTopRespectingMotion } from './utils/motion';
import { formatRouteAnnouncement } from './utils/a11y';
import type { EngineeringApplication } from './types/curriculum';
import type { ApplicationExperimentId } from './types/experiments';

const STORAGE_COMPLETED_KEY = 'mogedlab_completed_topics_v1';
const STORAGE_RECENT_KEY = 'mogedlab_recent_topic_v1';

const PATH_TO_ROUTE: Record<string, AppRoute> = {
  '/': 'home',
  '/chapters': 'chapters',
  '/chapter-detail': 'chapter-detail',
  '/laboratory': 'laboratory',
  '/virtual-lab': 'virtual-lab',
  '/media-lab': 'media-lab',
  '/tradeoffs': 'tradeoffs',
  '/applications': 'applications',
  '/resources': 'resources',
  '/architecture': 'architecture',
};

interface ParsedUrlState {
  route: AppRoute;
  experimentId: ApplicationExperimentId | null;
  unknownExperimentId: string | null;
  chapterId?: string;
  topicId?: string;
  sectionId?: string;
  tradeoffId?: string;
  labPresetKey?: string;
  resourceId?: string;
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
  const labPresetKey = params.get('labPreset') ?? undefined;
  const resourceId = params.get('resource') ?? undefined;

  if (params.get('autostart') === '1' || expParam !== null || labPresetKey !== undefined) {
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
    sectionId: params.get('section') ?? undefined,
    tradeoffId: params.get('tradeoff') ?? undefined,
    labPresetKey,
    resourceId,
  };
}

function buildUrlForNavigation(
  route: AppRoute,
  options?: NavigateOptions
): string {
  if (route === 'home') return '/';
  if (route === 'laboratory') {
    const p = new URLSearchParams();
    if (options?.experimentId) {
      p.set('experiment', options.experimentId);
    } else if (options?.labPresetKey) {
      p.set('labPreset', options.labPresetKey);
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
  return `/${route}`;
}

export default function App() {
  const [initialUrlState] = useState<ParsedUrlState>(() => parseUrlLocation());
  const [initialResolvedLab] = useState(() =>
    initialUrlState.route === 'laboratory'
      ? resolveLabConfigFromUrl({
          resourceId: initialUrlState.resourceId,
          labPresetKey: initialUrlState.labPresetKey,
        })
      : {}
  );

  const [activeRoute, setActiveRoute] = useState<AppRoute>(initialUrlState.route);
  const [activeExperimentId, setActiveExperimentId] = useState<ApplicationExperimentId | null>(
    initialUrlState.experimentId
  );
  const [experimentParamOverrides, setExperimentParamOverrides] = useState<Record<
    string,
    unknown
  > | null>(initialResolvedLab.experimentOverrides ?? null);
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
  const [selectedSectionId, setSelectedSectionId] = useState<string | undefined>(
    initialUrlState.sectionId
  );
  const [sectionFocusNonce, setSectionFocusNonce] = useState<number>(0);
  const [selectedTradeoffId, setSelectedTradeoffId] = useState<string | undefined>(
    initialUrlState.tradeoffId
  );
  const [isVirtualLabFocusMode, setIsVirtualLabFocusMode] = useState(false);
  const isMobile = useIsMobile();
  const [externalLabPreset, setExternalLabPreset] =
    useState<ExternalLabPresetPayload | null>(initialResolvedLab.externalPreset ?? null);
  const [sharedMedia, setSharedMedia] = useState<SharedUploadedMediaState>({
    mediaKind: 'audio',
    file: null,
    metadata: null,
    audioAsset: null,
    videoAsset: null,
  });

  const [completedTopicIds, setCompletedTopicIds] = useState<string[]>(() => {
    try {
      const validTopicIds = new Set(
        getChaptersByStatus('published').flatMap((c) => c.topics.map((t) => t.id))
      );
      const raw = localStorage.getItem(STORAGE_COMPLETED_KEY);
      const parsed = raw ? (JSON.parse(raw) as string[]) : [];
      return parsed.filter((id) => validTopicIds.has(id));
    } catch {
      return [];
    }
  });

  const [recentTopicTitle, setRecentTopicTitle] = useState<string | undefined>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_RECENT_KEY) ?? undefined;
      if (!saved) return undefined;
      const validTitles = new Set(
        getChaptersByStatus('published').flatMap((c) => c.topics.map((t) => t.title))
      );
      if (!validTitles.has(saved)) {
        localStorage.removeItem(STORAGE_RECENT_KEY);
        return undefined;
      }
      return saved;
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
      if (parsed.route !== 'virtual-lab') {
        setIsVirtualLabFocusMode(false);
        void exitWorkspaceFullscreen();
      }
      setActiveExperimentId(parsed.experimentId);
      setUnknownExperimentId(parsed.unknownExperimentId);
      if (parsed.chapterId) setSelectedChapterId(parsed.chapterId);
      setSelectedTopicId(parsed.topicId);
      setSelectedSectionId(parsed.sectionId);
      if (parsed.sectionId) setSectionFocusNonce((n) => n + 1);
      if (parsed.tradeoffId) setSelectedTradeoffId(parsed.tradeoffId);

      if (parsed.route === 'laboratory') {
        const resolved = resolveLabConfigFromUrl({
          resourceId: parsed.resourceId,
          labPresetKey: parsed.labPresetKey,
        });
        setExperimentParamOverrides(resolved.experimentOverrides ?? null);
        if (resolved.externalPreset) {
          setExternalLabPreset(resolved.externalPreset);
        } else if (!parsed.labPresetKey && !parsed.resourceId) {
          setExternalLabPreset(null);
        }
        if (parsed.experimentId) {
          setExperimentLaunchNonce((n) => n + 1);
        }
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleNavigate = (route: AppRoute, options?: NavigateOptions) => {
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
    setSelectedSectionId(options?.sectionId);
    if (options?.sectionId) {
      setSectionFocusNonce((n) => n + 1);
    }
    if (options?.tradeoffId) {
      setSelectedTradeoffId(options.tradeoffId);
    }

    const nextExperimentId =
      route === 'laboratory' ? (options?.experimentId ?? null) : null;

    if (route === 'laboratory') {
      const resolved = resolveLabConfigFromUrl({
        resourceId: options?.resourceId,
        labPresetKey: options?.labPresetKey,
      });
      setExperimentParamOverrides(resolved.experimentOverrides ?? null);
      if (resolved.externalPreset) {
        setExternalLabPreset(resolved.externalPreset);
      } else if (!options?.experimentId && !options?.labPresetKey && !options?.resourceId) {
        // Keep any explicit externalLabPreset passed by ApplicationsView if no URL preset key
      }
      if (nextExperimentId) {
        setExperimentLaunchNonce((n) => n + 1);
      }
    } else {
      setExperimentParamOverrides(null);
    }

    setActiveExperimentId(nextExperimentId);
    setUnknownExperimentId(null);
    if (route !== 'virtual-lab') {
      setIsVirtualLabFocusMode(false);
      void exitWorkspaceFullscreen();
    }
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

    if (!options?.sectionId) {
      scrollToTopRespectingMotion();
    }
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

  const handleToggleVirtualLabFocusMode = () => {
    setIsVirtualLabFocusMode((prev) => {
      const next = !prev;
      if (next) {
        void requestWorkspaceFullscreen();
      } else {
        void exitWorkspaceFullscreen();
      }
      return next;
    });
  };

  const handleExitVirtualLabFocusMode = () => {
    setIsVirtualLabFocusMode(false);
    void exitWorkspaceFullscreen();
  };

  const isVirtualLabRoute = activeRoute === 'virtual-lab';

  if (isMobile) {
    const exploreSection =
      activeRoute === 'resources'
        ? 'resources'
        : activeRoute === 'tradeoffs'
        ? 'tradeoffs'
        : 'applications';

    return (
      <MobileAppShell
        activeRoute={activeRoute}
        onNavigate={handleNavigate}
        compactHeader={isVirtualLabRoute}
        hideChrome={isVirtualLabRoute && isVirtualLabFocusMode}
        fullBleed={isVirtualLabRoute}
      >
        <div
          key={activeRoute}
          className={`ml-page-enter ${isVirtualLabRoute ? 'flex flex-1 min-h-0 flex-col' : ''}`}
        >
        {activeRoute === 'home' ? (
          <MobileHomeView
            onNavigate={handleNavigate}
            recentTopicTitle={recentTopicTitle}
            completedTopicIds={completedTopicIds}
          />
        ) : activeRoute === 'chapters' || activeRoute === 'chapter-detail' ? (
          <MobileLearnView
            mode={activeRoute === 'chapters' ? 'directory' : 'reader'}
            chapterId={selectedChapterId}
            initialTopicId={selectedTopicId}
            initialSectionId={selectedSectionId}
            sectionFocusNonce={sectionFocusNonce}
            completedTopicIds={completedTopicIds}
            onToggleTopicComplete={handleToggleTopicComplete}
            onNavigate={handleNavigate}
          />
        ) : activeRoute === 'media-lab' ? (
          <MobileMediaView
            sharedMedia={sharedMedia}
            onUpdateSharedMedia={setSharedMedia}
            onNavigate={handleNavigate}
          />
        ) : activeRoute === 'laboratory' ? (
          <MobileLabView
            externalPreset={externalLabPreset}
            activeExperimentId={activeExperimentId}
            experimentParamOverrides={experimentParamOverrides}
            unknownExperimentId={unknownExperimentId}
            experimentLaunchNonce={experimentLaunchNonce}
            onSelectExperiment={handleSelectExperiment}
            onExitExperiment={() => handleNavigate('laboratory', { experimentId: null })}
            onBackToApplications={() => handleNavigate('applications')}
            onDismissUnknownExperiment={() => setUnknownExperimentId(null)}
            onNavigate={handleNavigate}
          />
        ) : activeRoute === 'virtual-lab' ? (
          <VirtualLabView
            compactMobile
            isFocusMode={isVirtualLabFocusMode}
            onToggleFocusMode={handleToggleVirtualLabFocusMode}
            onExitFocusMode={handleExitVirtualLabFocusMode}
          />
        ) : activeRoute === 'architecture' ? (
          <ArchitectureDocsView onNavigate={handleNavigate} />
        ) : (
          <MobileExploreView
            activeSection={exploreSection}
            initialTradeoffId={selectedTradeoffId}
            sharedMedia={sharedMedia}
            onSimulateApplication={handleSimulateApplication}
            onNavigate={handleNavigate}
          />
        )}
        </div>
      </MobileAppShell>
    );
  }

  const hideGlobalChrome = isVirtualLabRoute && isVirtualLabFocusMode;

  return (
    <div
      className={`flex flex-col ml-canvas ${
        hideGlobalChrome
          ? 'h-[100dvh] overflow-hidden pb-0'
          : isVirtualLabRoute
          ? 'min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden pb-[calc(4.25rem+env(safe-area-inset-bottom,0px))] lg:pb-0'
          : 'min-h-screen pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] lg:pb-0'
      }`}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-xl focus:border focus:border-[var(--ml-accent)] focus:bg-[var(--ml-bg-surface)] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-[var(--ml-text-primary)] focus:shadow-lg"
      >
        Skip to main content
      </a>
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {formatRouteAnnouncement(activeRoute)}
      </div>

      {!hideGlobalChrome && (
        <Navbar
          activeRoute={activeRoute}
          onNavigate={handleNavigate}
          compact={isVirtualLabRoute}
        />
      )}

      <main
        id="main-content"
        tabIndex={-1}
        key={activeRoute}
        className={`flex-1 ml-page-enter focus:outline-none ${
          isVirtualLabRoute ? 'flex flex-col min-h-0 overflow-hidden' : ''
        }`}
      >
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
            initialSectionId={selectedSectionId}
            sectionFocusNonce={sectionFocusNonce}
            onNavigate={handleNavigate}
            completedTopicIds={completedTopicIds}
            onToggleTopicComplete={handleToggleTopicComplete}
          />
        )}
        {activeRoute === 'laboratory' && (
          <InteractiveLabView
            externalPreset={externalLabPreset}
            activeExperimentId={activeExperimentId}
            experimentParamOverrides={experimentParamOverrides}
            unknownExperimentId={unknownExperimentId}
            experimentLaunchNonce={experimentLaunchNonce}
            onSelectExperiment={handleSelectExperiment}
            onExitExperiment={() => handleNavigate('laboratory', { experimentId: null })}
            onBackToApplications={() => handleNavigate('applications')}
            onDismissUnknownExperiment={() => setUnknownExperimentId(null)}
            onNavigate={handleNavigate}
          />
        )}
        {activeRoute === 'virtual-lab' && (
          <VirtualLabView
            isFocusMode={isVirtualLabFocusMode}
            onToggleFocusMode={handleToggleVirtualLabFocusMode}
            onExitFocusMode={handleExitVirtualLabFocusMode}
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
        {activeRoute === 'resources' && <ResourcesView onNavigate={handleNavigate} />}
        {activeRoute === 'architecture' && (
          <ArchitectureDocsView onNavigate={handleNavigate} />
        )}
      </main>

      {!isVirtualLabRoute && <Footer onNavigate={handleNavigate} />}
      {!hideGlobalChrome && (
        <MobileBottomNav activeRoute={activeRoute} onNavigate={handleNavigate} />
      )}
    </div>
  );
}
