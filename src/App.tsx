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
import type {
  EngineeringApplication,
  GeneralSignalLabPresetId,
} from './types/curriculum';
import type { ApplicationExperimentId } from './types/experiments';
import {
  buildUrlForNavigation,
  parseUrlLocation,
  type AppNavigationOptions,
  type ParsedUrlState,
  type ResourceHubTab,
} from './utils/navigation';

const STORAGE_COMPLETED_KEY = 'mogedlab_completed_topics_v1';
const STORAGE_RECENT_KEY = 'mogedlab_recent_topic_v1';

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

  const [labPresetId, setLabPresetId] = useState<GeneralSignalLabPresetId | undefined>(
    initialUrlState.presetId
  );
  const [launchedResourceId, setLaunchedResourceId] = useState<string | null>(
    initialUrlState.resourceId ?? null
  );
  const [resourceLaunchNonce, setResourceLaunchNonce] = useState<number>(0);

  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    initialUrlState.chapterId ?? 'dc-ch1'
  );
  const [selectedTopicId, setSelectedTopicId] = useState<string | undefined>(
    initialUrlState.topicId
  );
  const [targetSectionId, setTargetSectionId] = useState<string | undefined>(
    initialUrlState.sectionId
  );
  const [sectionHighlightNonce, setSectionHighlightNonce] = useState<number>(0);

  const [selectedTradeoffId, setSelectedTradeoffId] = useState<string | undefined>(
    initialUrlState.tradeoffId
  );
  const [resourceTab, setResourceTab] = useState<ResourceHubTab>(
    initialUrlState.resourceTab ?? 'equations'
  );
  const [selectedFormulaId, setSelectedFormulaId] = useState<string | undefined>(
    initialUrlState.formulaId
  );
  const [selectedGlossaryId, setSelectedGlossaryId] = useState<string | undefined>(
    initialUrlState.glossaryId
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
      setLabPresetId(parsed.presetId);
      setLaunchedResourceId(parsed.resourceId ?? null);
      if (parsed.resourceId || parsed.presetId) {
        setResourceLaunchNonce((n) => n + 1);
      }
      if (parsed.chapterId) setSelectedChapterId(parsed.chapterId);
      setSelectedTopicId(parsed.topicId);
      setTargetSectionId(parsed.sectionId);
      if (parsed.sectionId) {
        setSectionHighlightNonce((n) => n + 1);
      }
      if (parsed.tradeoffId) setSelectedTradeoffId(parsed.tradeoffId);
      if (parsed.resourceTab) setResourceTab(parsed.resourceTab);
      setSelectedFormulaId(parsed.formulaId);
      setSelectedGlossaryId(parsed.glossaryId);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleNavigate = (route: AppRoute, options?: AppNavigationOptions) => {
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
    setTargetSectionId(options?.sectionId);
    if (options?.sectionId) {
      setSectionHighlightNonce((n) => n + 1);
    }

    if (options?.tradeoffId) {
      setSelectedTradeoffId(options.tradeoffId);
    }

    if (route === 'resources') {
      if (options?.resourceTab) {
        setResourceTab(options.resourceTab);
      } else if (options?.formulaId) {
        setResourceTab('explorer');
      } else if (options?.glossaryId) {
        setResourceTab('glossary');
      }
      setSelectedFormulaId(options?.formulaId);
      setSelectedGlossaryId(options?.glossaryId);
    }

    const nextExperimentId =
      route === 'laboratory' ? (options?.experimentId ?? null) : null;
    setActiveExperimentId(nextExperimentId);
    setUnknownExperimentId(null);

    if (route === 'laboratory') {
      setLabPresetId(options?.presetId);
      setLaunchedResourceId(options?.resourceId ?? null);
      if (options?.resourceId || options?.presetId) {
        setResourceLaunchNonce((n) => n + 1);
      }
    } else {
      setLabPresetId(undefined);
      setLaunchedResourceId(null);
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

    if (!options?.sectionId && !(route === 'resources' && (options?.formulaId || options?.glossaryId))) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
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
            targetSectionId={targetSectionId}
            highlightNonce={sectionHighlightNonce}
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
            initialPresetId={labPresetId}
            launchedResourceId={launchedResourceId}
            resourceLaunchNonce={resourceLaunchNonce}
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
        {activeRoute === 'resources' && (
          <ResourcesView
            onNavigate={handleNavigate}
            activeTab={resourceTab}
            selectedFormulaId={selectedFormulaId}
            selectedGlossaryId={selectedGlossaryId}
          />
        )}
        {activeRoute === 'assessments' && <AssessmentsView />}
        {activeRoute === 'architecture' && (
          <ArchitectureDocsView onNavigate={handleNavigate} />
        )}
      </div>

      <Footer onNavigate={handleNavigate} />
    </div>
  );
}
