import { useEffect, useState } from 'react';
import { Footer } from './components/layout/Footer';
import { Navbar, type AppRoute } from './components/layout/Navbar';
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

const STORAGE_COMPLETED_KEY = 'mogedlab_completed_topics_v1';
const STORAGE_RECENT_KEY = 'mogedlab_recent_topic_v1';

export default function App() {
  const [activeRoute, setActiveRoute] = useState<AppRoute>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'laboratory';
      const r = params.get('route') as AppRoute | null;
      if (r) return r;
    }
    return 'home';
  });

  const [selectedChapterId, setSelectedChapterId] = useState<string>('dc-ch1');
  const [selectedTopicId, setSelectedTopicId] = useState<string | undefined>(undefined);
  const [selectedTradeoffId, setSelectedTradeoffId] = useState<string | undefined>(undefined);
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

  const handleNavigate = (
    route: AppRoute,
    options?: { chapterId?: string; topicId?: string; tradeoffId?: string }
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
    setActiveRoute(route);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSimulateApplication = (app: EngineeringApplication) => {
    if (app.labPreset) {
      setExternalLabPreset({
        nonce: Date.now(),
        sourceAppTitle: app.title,
        preset: app.labPreset,
      });
    }
    handleNavigate('laboratory');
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
          <InteractiveLabView externalPreset={externalLabPreset} />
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
