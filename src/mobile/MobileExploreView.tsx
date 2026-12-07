import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  ExternalLink,
  Play,
  RotateCcw,
  Sliders,
  SlidersHorizontal,
  Square,
} from 'lucide-react';
import { ApplicationHeroVisual } from '../components/applications/ApplicationHeroVisual';
import { BeginnerParameterExplorer } from '../components/applications/BeginnerParameterExplorer';
import { SignalFlowDiagram } from '../components/applications/SignalFlowDiagram';
import { AnimatedMediaPipeline } from '../components/media/AnimatedMediaPipeline';
import { AudioComparisonPanel } from '../components/media/AudioComparisonPanel';
import { MediaUploadZone } from '../components/media/MediaUploadZone';
import { ProcessExplanationPanel } from '../components/media/ProcessExplanationPanel';
import { VideoComparisonPanel } from '../components/media/VideoComparisonPanel';
import { engineeringApplications } from '../content/applications';
import { getBeginnerGuideByApplicationId } from '../content/beginnerApplications';
import {
  getAudioProcessGuides,
  getVideoProcessGuides,
} from '../content/mediaProcessGuides';
import { getChapterById } from '../content/registry/curriculumRegistry';
import type { NavigateFn } from '../content/resourceNavigation';
import type { SharedUploadedMediaState } from '../features/media-lab/MediaLabView';
import {
  decodeAudioFileInBrowser,
  decodeVideoFileInBrowser,
  validateMediaFileBasic,
} from '../services/media/browserMediaDecoder';
import {
  executeAudioTransmissionAsync,
  executeVideoTransmissionAsync,
} from '../services/media/mediaWorkerClient';
import {
  createDefaultAudioTransmissionConfig,
  isDigitalAudioMode,
} from '../simulation-engine/mediaAudioDsp';
import { createDefaultVideoTransmissionConfig } from '../simulation-engine/mediaVideoDsp';
import type { EngineeringApplication } from '../types/curriculum';
import type {
  AudioProcessingMode,
  AudioTransmissionConfig,
  AudioTransmissionResult,
  MediaKind,
  UploadedMediaMetadata,
  VideoDigitalModulation,
  VideoTransmissionConfig,
  VideoTransmissionResult,
} from '../types/mediaLab';

interface MobileExploreViewProps {
  mode: 'applications' | 'media-lab';
  sharedMedia: SharedUploadedMediaState;
  onUpdateSharedMedia: (next: SharedUploadedMediaState) => void;
  onSimulateApplication: (app: EngineeringApplication) => void;
  onNavigate: NavigateFn;
}

const SHORT_APP_LABELS: Record<string, string> = {
  'app-satellite-comms': 'Satellite',
  'app-radar-systems': 'Radar',
  'app-optical-fiber': 'Optical',
  'app-wireless-mimo': '5G MIMO',
  'app-am-fm-broadcast': 'Radio',
  'app-sdr-transceiver': 'SDR',
};

const AUDIO_MODES: Array<{ id: AudioProcessingMode; label: string; tag: string }> = [
  { id: 'am', label: 'AM', tag: 'Envelope' },
  { id: 'dsb-sc', label: 'DSB-SC', tag: 'Coherent' },
  { id: 'ssb-usb', label: 'SSB-USB', tag: 'Half BW' },
  { id: 'fm', label: 'FM', tag: 'Wideband' },
  { id: 'pm', label: 'PM', tag: 'Phase' },
  { id: 'digital-bpsk', label: 'BPSK', tag: '1 b/sym' },
  { id: 'digital-qpsk', label: 'QPSK', tag: '2 b/sym' },
  { id: 'digital-16qam', label: '16-QAM', tag: '4 b/sym' },
];

const VIDEO_MODS: Array<{ id: VideoDigitalModulation; label: string }> = [
  { id: 'bpsk', label: 'BPSK (Robust)' },
  { id: 'qpsk', label: 'QPSK (Balanced)' },
  { id: '16qam', label: '16-QAM (Dense)' },
];

export function MobileExploreView({
  mode,
  sharedMedia,
  onUpdateSharedMedia,
  onSimulateApplication,
  onNavigate,
}: MobileExploreViewProps) {
  return (
    <div className="space-y-4">
      {/* Top Segmented Hub Switcher */}
      <div
        className="grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-[#0b1120] p-1"
        role="tablist"
        aria-label="Explore destination"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'applications'}
          onClick={() => onNavigate('applications')}
          className={`min-h-[44px] rounded-lg px-3 text-sm font-semibold transition-colors cursor-pointer ${
            mode === 'applications'
              ? 'bg-cyan-500 text-slate-950'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          Applications (6)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'media-lab'}
          onClick={() => onNavigate('media-lab')}
          className={`min-h-[44px] rounded-lg px-3 text-sm font-semibold transition-colors cursor-pointer ${
            mode === 'media-lab'
              ? 'bg-cyan-500 text-slate-950'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          Media Lab
        </button>
      </div>

      {mode === 'applications' ? (
        <MobileApplicationsPanel
          onSimulateApplication={onSimulateApplication}
          onNavigate={onNavigate}
        />
      ) : (
        <MobileMediaLabPanel
          sharedMedia={sharedMedia}
          onUpdateSharedMedia={onUpdateSharedMedia}
          onNavigate={onNavigate}
        />
      )}
    </div>
  );
}

type BeginnerTab = 'overview' | 'flow' | 'params' | 'links';

function MobileApplicationsPanel({
  onSimulateApplication,
  onNavigate,
}: {
  onSimulateApplication: (app: EngineeringApplication) => void;
  onNavigate: NavigateFn;
}) {
  const [selectedAppId, setSelectedAppId] = useState<string>(
    engineeringApplications[0]?.id ?? 'app-satellite-comms'
  );
  const [level, setLevel] = useState<'beginner' | 'advanced'>('beginner');
  const [beginnerTab, setBeginnerTab] = useState<BeginnerTab>('overview');
  const [showTerms, setShowTerms] = useState(false);

  const activeApp = useMemo(
    () =>
      engineeringApplications.find((a) => a.id === selectedAppId) ??
      engineeringApplications[0],
    [selectedAppId]
  );
  const guide = activeApp
    ? getBeginnerGuideByApplicationId(activeApp.id)
    : undefined;

  if (!activeApp) return null;

  return (
    <div className="space-y-3.5">
      {/* Horizontal System Switcher */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
        role="tablist"
        aria-label="Choose engineering application"
      >
        {engineeringApplications.map((app) => {
          const active = app.id === activeApp.id;
          return (
            <button
              key={app.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setSelectedAppId(app.id);
                setBeginnerTab('overview');
                setShowTerms(false);
              }}
              className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'border-cyan-500 bg-cyan-500 text-slate-950'
                  : 'border-slate-800 bg-[#0b1120] text-slate-300'
              }`}
            >
              {SHORT_APP_LABELS[app.id] ?? app.title}
            </button>
          );
        })}
      </div>

      {/* Level Toggle */}
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-[#0b1120] p-1">
        <button
          type="button"
          onClick={() => setLevel('beginner')}
          className={`min-h-[42px] rounded-lg text-sm font-semibold cursor-pointer ${
            level === 'beginner'
              ? 'bg-cyan-500/20 text-cyan-300'
              : 'text-slate-400'
          }`}
        >
          Beginner Guide
        </button>
        <button
          type="button"
          onClick={() => setLevel('advanced')}
          className={`min-h-[42px] rounded-lg text-sm font-semibold cursor-pointer ${
            level === 'advanced'
              ? 'bg-cyan-500/20 text-cyan-300'
              : 'text-slate-400'
          }`}
        >
          Advanced Specs
        </button>
      </div>

      {/* Hero Summary Card */}
      <article className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0b1120]">
        <ApplicationHeroVisual
          application={activeApp}
          className="aspect-[16/9] w-full border-b border-slate-800/80"
        />
        <div className="p-4 space-y-3">
          <div className="font-mono text-sm uppercase tracking-wider text-cyan-400">
            {activeApp.domain}
          </div>
          <h1 className="font-display text-[26px] font-bold text-white leading-[1.18] tracking-tight">
            {activeApp.title}
          </h1>
          <p className="text-base leading-relaxed text-slate-200">
            {level === 'beginner' && guide
              ? guide.friendlyTagline
              : activeApp.summary}
          </p>

          <button
            type="button"
            onClick={() => onSimulateApplication(activeApp)}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-base font-semibold text-slate-950 cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Simulate in Laboratory</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </article>

      {level === 'beginner' && guide ? (
        <div className="space-y-3.5">
          {/* Focused Tabs within Selected Beginner Guide */}
          <div className="grid grid-cols-4 gap-1 rounded-xl border border-slate-800 bg-[#0b1120] p-1">
            {(
              [
                { id: 'overview', label: 'Basics' },
                { id: 'flow', label: 'How' },
                { id: 'params', label: 'Params' },
                { id: 'links', label: 'Learn' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setBeginnerTab(t.id)}
                className={`min-h-[42px] rounded-lg px-1 text-sm font-semibold cursor-pointer ${
                  beginnerTab === t.id
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {beginnerTab === 'overview' && (
            <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 space-y-4">
              <div className="space-y-3 text-base text-slate-200 leading-relaxed">
                {guide.whatIsIt.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowTerms((v) => !v)}
                aria-expanded={showTerms}
                className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-800 bg-[#070b16] px-3.5 text-sm font-semibold text-cyan-300 cursor-pointer"
              >
                <span>Simple Word Definitions ({guide.helpfulTerms.length})</span>
                {showTerms ? (
                  <ChevronUp className="h-4 w-4 shrink-0" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0" />
                )}
              </button>

              {showTerms && (
                <div className="space-y-3 rounded-xl border border-slate-800 bg-[#070b16] p-3.5">
                  {guide.helpfulTerms.map((term) => (
                    <div key={term.term}>
                      <div className="text-[17px] font-semibold text-cyan-300">
                        {term.term}
                      </div>
                      <p className="mt-1 text-[15px] leading-relaxed text-slate-300">
                        {term.plainDefinition}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2.5 border-t border-slate-800 pt-3.5">
                <h2 className="font-display text-[20px] font-bold leading-snug text-white">
                  Real-Life Uses
                </h2>
                {guide.realWorldUses.map((u) => (
                  <div
                    key={u.place}
                    className="rounded-xl border border-slate-800 bg-[#070b16] p-3.5"
                  >
                    <div className="text-[17px] font-semibold leading-snug text-white">
                      {u.place}
                    </div>
                    <p className="mt-1 text-[15px] leading-relaxed text-slate-300">
                      {u.explanation}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {beginnerTab === 'flow' && (
            <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 space-y-4">
              <SignalFlowDiagram
                nodes={guide.flowNodes}
                systemTitle={activeApp.title}
              />
              <ol className="space-y-2.5">
                {guide.howItWorksSteps.map((step, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-3 rounded-xl border border-slate-800 bg-[#070b16] p-3.5 text-[15px] leading-relaxed text-slate-200"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-cyan-500/15 font-mono text-sm font-bold text-cyan-300">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>

              <div className="space-y-2.5 border-t border-slate-800 pt-3.5">
                <h2 className="font-display text-[20px] font-bold leading-snug text-white">
                  Key Hardware Parts
                </h2>
                {guide.components.map((comp) => (
                  <div
                    key={comp.name}
                    className="rounded-xl border border-slate-800 bg-[#070b16] p-3.5"
                  >
                    <div className="text-[17px] font-semibold leading-snug text-cyan-300">
                      {comp.name}
                    </div>
                    <p className="mt-1 text-[15px] leading-relaxed text-slate-300">
                      {comp.plainRole}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {beginnerTab === 'params' && (
            <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 min-w-0">
              <BeginnerParameterExplorer
                key={activeApp.id}
                application={activeApp}
                parameterGuides={guide.parameterGuides}
                parameterGuidesIntro={guide.parameterGuidesIntro}
                sandboxIntro={guide.sandboxIntro}
                onSimulateApplication={onSimulateApplication}
              />
            </div>
          )}

          {beginnerTab === 'links' && (
            <div className="space-y-3.5">
              <div className="rounded-2xl border border-cyan-500/35 bg-[#0b1120] p-4 space-y-2.5">
                <div className="font-mono text-sm text-cyan-400">
                  Recommended Starting Method
                </div>
                <h2 className="font-display text-[20px] font-bold leading-snug text-white">
                  {guide.recommendedMethod.methodName}
                </h2>
                <p className="text-base text-slate-200 leading-relaxed">
                  {guide.recommendedMethod.whySuitableForBeginners}
                </p>
                <div className="pt-1 space-y-2 text-[15px] leading-relaxed text-slate-300">
                  {guide.recommendedMethod.whatToObserveInSimulation.map((obs) => (
                    <div key={obs} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-cyan-400" />
                      <span>{obs}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Related Chapters — never truncate chapter titles */}
              <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 space-y-3">
                <h2 className="font-display text-[20px] font-bold leading-snug text-white">
                  Related Chapters
                </h2>
                <div className="grid grid-cols-1 min-[390px]:grid-cols-2 gap-2.5">
                  {activeApp.relatedChapterIds.map((chId) => {
                    const ch = getChapterById(chId);
                    if (!ch) return null;
                    return (
                      <button
                        key={chId}
                        type="button"
                        onClick={() =>
                          onNavigate('chapter-detail', { chapterId: chId })
                        }
                        className="flex min-h-[48px] items-center rounded-xl border border-slate-800 bg-[#070b16] px-3.5 py-2.5 text-left text-[15px] font-semibold leading-snug text-cyan-300 cursor-pointer"
                      >
                        Ch {ch.number} · {ch.title}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* External Resources — full wrapping titles */}
              <div className="space-y-2.5">
                {guide.learnMoreResources.map((res) => (
                  <a
                    key={res.url}
                    href={res.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0b1120] p-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-sm text-cyan-400">
                        {res.actionLabel} · {res.provider}
                      </div>
                      <div className="mt-1 text-[17px] font-semibold leading-snug text-white">
                        {res.title}
                      </div>
                    </div>
                    <ExternalLink className="mt-1 h-4 w-4 shrink-0 text-cyan-400" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Advanced System Spec View */
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3 rounded-2xl border border-slate-800 bg-[#0b1120] p-4">
            {activeApp.typicalParameters.map((p) => (
              <div key={p.label} className="min-w-0 rounded-xl border border-slate-800/80 bg-[#070b16] p-3">
                <div className="text-sm text-slate-400">{p.label}</div>
                <div className="mt-0.5 font-mono text-base font-semibold text-white">
                  {p.value}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 space-y-3.5 leading-relaxed">
            <div>
              <h2 className="font-display text-[20px] font-bold text-white">
                Engineering Challenge
              </h2>
              <p className="mt-1.5 text-base text-slate-300">
                {activeApp.engineeringChallenge}
              </p>
            </div>
            <div className="border-t border-slate-800 pt-3">
              <h2 className="font-display text-[20px] font-bold text-white">
                System Architecture Role
              </h2>
              <p className="mt-1.5 text-base text-slate-300">{activeApp.systemRole}</p>
            </div>
          </div>

          {activeApp.signalChainSteps && (
            <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-[19px] font-bold text-cyan-300">
                <Cpu className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>4-Stage Signal Chain</span>
              </div>
              {activeApp.signalChainSteps.map((s) => (
                <div
                  key={s.stage}
                  className="rounded-xl border border-slate-800 bg-[#070b16] p-3.5"
                >
                  <div className="text-[17px] font-semibold text-white">{s.stage}</div>
                  <p className="mt-1 text-[15px] leading-relaxed text-slate-300">
                    {s.detail}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MobileMediaLabPanel({
  sharedMedia,
  onUpdateSharedMedia,
  onNavigate,
}: {
  sharedMedia: SharedUploadedMediaState;
  onUpdateSharedMedia: (next: SharedUploadedMediaState) => void;
  onNavigate: NavigateFn;
}) {
  const [maxSizeMb, setMaxSizeMb] = useState(25);
  const [isDecoding, setIsDecoding] = useState(false);
  const [decodeProgressPct, setDecodeProgressPct] = useState(0);
  const [decodeStatusText, setDecodeStatusText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [audioConfig, setAudioConfig] = useState<AudioTransmissionConfig>(() =>
    createDefaultAudioTransmissionConfig()
  );
  const [videoConfig, setVideoConfig] = useState<VideoTransmissionConfig>(() =>
    createDefaultVideoTransmissionConfig()
  );

  const [isRunningSim, setIsRunningSim] = useState(false);
  const [simProgressPct, setSimProgressPct] = useState(0);
  const [simProgressLabel, setSimProgressLabel] = useState('');
  const [audioResult, setAudioResult] = useState<AudioTransmissionResult | null>(null);
  const [videoResult, setVideoResult] = useState<VideoTransmissionResult | null>(null);
  const [selectedStageIdx, setSelectedStageIdx] = useState(0);
  const [showAdvancedParams, setShowAdvancedParams] = useState(false);
  const [showProcessGuide, setShowProcessGuide] = useState(false);

  const decodeAbortRef = useRef<AbortController | null>(null);
  const simAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      decodeAbortRef.current?.abort();
      simAbortRef.current?.abort();
    };
  }, []);

  const { mediaKind, file, metadata, audioAsset, videoAsset } = sharedMedia;
  const isDigitalAudio = isDigitalAudioMode(audioConfig.mode);

  const revokeOldUrl = (meta: UploadedMediaMetadata | null) => {
    if (meta?.objectUrl) URL.revokeObjectURL(meta.objectUrl);
  };

  const handleMediaKindChange = (nextKind: MediaKind) => {
    if (nextKind === mediaKind) return;
    setErrorMessage(null);
    setAudioResult(null);
    setVideoResult(null);
    setSelectedStageIdx(0);
    revokeOldUrl(metadata);
    onUpdateSharedMedia({
      mediaKind: nextKind,
      file: null,
      metadata: null,
      audioAsset: null,
      videoAsset: null,
    });
  };

  const handleFileSelected = async (selectedFile: File) => {
    setErrorMessage(null);
    setAudioResult(null);
    setVideoResult(null);

    const basic = validateMediaFileBasic(selectedFile, mediaKind, maxSizeMb);
    if (!basic.ok) {
      setErrorMessage(basic.error);
      return;
    }

    decodeAbortRef.current?.abort();
    const abortCtrl = new AbortController();
    decodeAbortRef.current = abortCtrl;

    setIsDecoding(true);
    setDecodeProgressPct(8);
    setDecodeStatusText(
      mediaKind === 'audio' ? 'Decoding audio samples...' : 'Inspecting video clip...'
    );

    try {
      if (mediaKind === 'audio') {
        const decoded = await decodeAudioFileInBrowser(selectedFile, maxSizeMb);
        if (abortCtrl.signal.aborted) {
          URL.revokeObjectURL(decoded.metadata.objectUrl);
          return;
        }
        revokeOldUrl(metadata);
        onUpdateSharedMedia({
          mediaKind: 'audio',
          file: selectedFile,
          metadata: decoded.metadata,
          audioAsset: decoded.audio,
          videoAsset: null,
        });
      } else {
        const decoded = await decodeVideoFileInBrowser(
          selectedFile,
          maxSizeMb,
          videoConfig.fps,
          videoConfig.resolutionTier,
          (pct, msg) => {
            setDecodeProgressPct(pct);
            setDecodeStatusText(msg);
          },
          abortCtrl.signal
        );
        revokeOldUrl(metadata);
        onUpdateSharedMedia({
          mediaKind: 'video',
          file: selectedFile,
          metadata: decoded.metadata,
          audioAsset: null,
          videoAsset: decoded.video,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to decode selected file.';
      if (msg !== 'CANCELLED') setErrorMessage(msg);
    } finally {
      setIsDecoding(false);
      setDecodeProgressPct(0);
      setDecodeStatusText('');
    }
  };

  const handleRunAudioSimulation = async () => {
    if (!audioAsset) return;
    setErrorMessage(null);
    simAbortRef.current?.abort();
    const ctrl = new AbortController();
    simAbortRef.current = ctrl;

    setIsRunningSim(true);
    setSimProgressPct(5);
    setSimProgressLabel('Preparing audio baseband');

    try {
      const res = await executeAudioTransmissionAsync(
        audioAsset.samples,
        audioAsset.sampleRateHz,
        audioConfig,
        {
          signal: ctrl.signal,
          onProgress: (pct, label) => {
            setSimProgressPct(pct);
            setSimProgressLabel(label);
          },
        }
      );
      setAudioResult(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Audio simulation failed.';
      if (msg !== 'CANCELLED') setErrorMessage(msg);
    } finally {
      setIsRunningSim(false);
    }
  };

  const handleRunVideoSimulation = async () => {
    if (!videoAsset) return;
    setErrorMessage(null);
    simAbortRef.current?.abort();
    const ctrl = new AbortController();
    simAbortRef.current = ctrl;

    setIsRunningSim(true);
    setSimProgressPct(4);
    setSimProgressLabel('Preparing video frames');

    try {
      let activeVideo = videoAsset;
      const targetW =
        videoConfig.resolutionTier === 'compact'
          ? 128
          : videoConfig.resolutionTier === 'standard'
          ? 192
          : 256;
      if (
        file &&
        (Math.abs(videoAsset.fps - videoConfig.fps) > 0.75 ||
          videoAsset.analysisWidth !== targetW)
      ) {
        const reDecoded = await decodeVideoFileInBrowser(
          file,
          maxSizeMb,
          videoConfig.fps,
          videoConfig.resolutionTier,
          (pct, msg) => {
            setSimProgressPct(Math.round(pct * 0.3));
            setSimProgressLabel(msg);
          },
          ctrl.signal
        );
        revokeOldUrl(metadata);
        onUpdateSharedMedia({
          mediaKind: 'video',
          file,
          metadata: reDecoded.metadata,
          audioAsset: null,
          videoAsset: reDecoded.video,
        });
        activeVideo = reDecoded.video;
      }

      const res = await executeVideoTransmissionAsync(
        activeVideo.frames,
        activeVideo.audio,
        videoConfig,
        {
          signal: ctrl.signal,
          onProgress: (pct, label) => {
            setSimProgressPct(Math.max(10, pct));
            setSimProgressLabel(label);
          },
        }
      );
      setVideoResult(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Video simulation failed.';
      if (msg !== 'CANCELLED') setErrorMessage(msg);
    } finally {
      setIsRunningSim(false);
    }
  };

  const processGuides =
    mediaKind === 'audio'
      ? getAudioProcessGuides(
          audioConfig.mode,
          audioConfig.basebandSampleRateHz,
          audioConfig.bitsPerSample
        )
      : getVideoProcessGuides(
          videoConfig.modulation,
          videoConfig.fps,
          videoConfig.qualityFactor
        );

  return (
    <div className="space-y-4">
      {/* Step 1: Upload */}
      <MediaUploadZone
        mediaKind={mediaKind}
        onMediaKindChange={handleMediaKindChange}
        maxSizeMb={maxSizeMb}
        onMaxSizeMbChange={setMaxSizeMb}
        metadata={metadata}
        isDecoding={isDecoding}
        decodeProgressPct={decodeProgressPct}
        decodeStatusText={decodeStatusText}
        errorMessage={errorMessage}
        onDismissError={() => setErrorMessage(null)}
        onFileSelected={handleFileSelected}
        onCancelDecoding={() => {
          decodeAbortRef.current?.abort();
          setIsDecoding(false);
        }}
        onRemoveMedia={() => {
          simAbortRef.current?.abort();
          setAudioResult(null);
          setVideoResult(null);
          revokeOldUrl(metadata);
          onUpdateSharedMedia({
            mediaKind,
            file: null,
            metadata: null,
            audioAsset: null,
            videoAsset: null,
          });
        }}
      />

      {/* Step 2: Compact Scheme & Channel Config */}
      <section className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[20px] font-bold text-white">
            2. Link &amp; Channel Config
          </h2>
          <button
            type="button"
            onClick={() =>
              mediaKind === 'audio'
                ? setAudioConfig(createDefaultAudioTransmissionConfig())
                : setVideoConfig(createDefaultVideoTransmissionConfig())
            }
            className="inline-flex min-h-[40px] items-center gap-1.5 text-sm text-slate-300 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        {mediaKind === 'audio' ? (
          <>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {AUDIO_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    setAudioConfig((prev) => ({ ...prev, mode: m.id }))
                  }
                  className={`min-h-[42px] rounded-xl border px-3.5 py-2 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    audioConfig.mode === m.id
                      ? 'border-cyan-500 bg-cyan-500 text-slate-950'
                      : 'border-slate-800 bg-[#070b16] text-slate-200'
                  }`}
                >
                  {m.label} · {m.tag}
                </button>
              ))}
            </div>

            <div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-300">Channel AWGN SNR</span>
                <span className="font-mono text-cyan-300 tabular-nums">
                  {audioConfig.channel.awgnEnabled
                    ? `${audioConfig.channel.snrDb.toFixed(1)} dB`
                    : 'Off'}
                </span>
              </div>
              <input
                type="range"
                aria-label="Audio SNR dB"
                min={0}
                max={35}
                step={0.5}
                value={audioConfig.channel.snrDb}
                onChange={(e) =>
                  setAudioConfig((prev) => ({
                    ...prev,
                    channel: {
                      ...prev.channel,
                      awgnEnabled: true,
                      snrDb: Number(e.target.value),
                    },
                  }))
                }
                className="moged-slider mt-2 w-full"
              />
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-1.5">
              {VIDEO_MODS.map((vm) => (
                <button
                  key={vm.id}
                  type="button"
                  onClick={() =>
                    setVideoConfig((prev) => ({ ...prev, modulation: vm.id }))
                  }
                  className={`min-h-[44px] rounded-xl border px-2 text-sm font-semibold cursor-pointer ${
                    videoConfig.modulation === vm.id
                      ? 'border-cyan-500 bg-cyan-500 text-slate-950'
                      : 'border-slate-800 bg-[#070b16] text-slate-200'
                  }`}
                >
                  {vm.label.split(' ')[0]}
                </button>
              ))}
            </div>

            <div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-300">Channel AWGN SNR</span>
                <span className="font-mono text-cyan-300 tabular-nums">
                  {videoConfig.channel.snrDb.toFixed(1)} dB
                </span>
              </div>
              <input
                type="range"
                aria-label="Video SNR dB"
                min={0}
                max={26}
                step={0.5}
                value={videoConfig.channel.snrDb}
                onChange={(e) =>
                  setVideoConfig((prev) => ({
                    ...prev,
                    channel: {
                      ...prev.channel,
                      awgnEnabled: true,
                      snrDb: Number(e.target.value),
                    },
                  }))
                }
                className="moged-slider mt-2 w-full"
              />
            </div>
          </>
        )}

        {/* Expandable Fine Parameters */}
        <button
          type="button"
          onClick={() => setShowAdvancedParams((v) => !v)}
          aria-expanded={showAdvancedParams}
          className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-800 bg-[#070b16] px-3.5 text-sm font-semibold text-cyan-300 cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Sliders className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Fine Parameters &amp; Impairments</span>
          </span>
          {showAdvancedParams ? (
            <ChevronUp className="h-4 w-4 shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" />
          )}
        </button>

        {showAdvancedParams && (
          <div className="space-y-3.5 rounded-xl border border-slate-800 bg-[#070b16] p-3.5 text-sm">
            {mediaKind === 'audio' ? (
              <>
                <div>
                  <label className="block text-slate-300">Sample Rate</label>
                  <select
                    value={audioConfig.basebandSampleRateHz}
                    onChange={(e) =>
                      setAudioConfig((prev) => ({
                        ...prev,
                        basebandSampleRateHz: Number(e.target.value) as 8000 | 12000 | 16000,
                      }))
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-[#0b1120] px-3 text-base text-cyan-300"
                  >
                    <option value={8000}>8,000 Hz</option>
                    <option value={12000}>12,000 Hz</option>
                    <option value={16000}>16,000 Hz</option>
                  </select>
                </div>

                {audioConfig.mode === 'am' && (
                  <div>
                    <div className="flex justify-between">
                      <span>AM Index (μ)</span>
                      <span className="font-mono text-cyan-300">
                        {audioConfig.amModulationIndex.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={1.4}
                      step={0.05}
                      value={audioConfig.amModulationIndex}
                      onChange={(e) =>
                        setAudioConfig((prev) => ({
                          ...prev,
                          amModulationIndex: Number(e.target.value),
                        }))
                      }
                      className="moged-slider mt-2 w-full"
                    />
                  </div>
                )}

                {audioConfig.mode === 'fm' && (
                  <div>
                    <div className="flex justify-between">
                      <span>FM Index (β)</span>
                      <span className="font-mono text-cyan-300">
                        {audioConfig.fmBeta.toFixed(1)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={5.0}
                      step={0.1}
                      value={audioConfig.fmBeta}
                      onChange={(e) =>
                        setAudioConfig((prev) => ({
                          ...prev,
                          fmBeta: Number(e.target.value),
                        }))
                      }
                      className="moged-slider mt-2 w-full"
                    />
                  </div>
                )}

                {isDigitalAudio && (
                  <div>
                    <label className="block text-slate-300">PCM Depth</label>
                    <select
                      value={audioConfig.bitsPerSample}
                      onChange={(e) =>
                        setAudioConfig((prev) => ({
                          ...prev,
                          bitsPerSample: Number(e.target.value) as 4 | 6 | 8,
                        }))
                      }
                      className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-[#0b1120] px-3 text-base text-cyan-300"
                    >
                      <option value={4}>4 bits/sample</option>
                      <option value={6}>6 bits/sample</option>
                      <option value={8}>8 bits/sample</option>
                    </select>
                  </div>
                )}

                <div>
                  <div className="flex justify-between">
                    <span>Phase Offset</span>
                    <span className="font-mono text-amber-300">
                      {audioConfig.channel.phaseOffsetDeg}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-90}
                    max={90}
                    step={5}
                    value={audioConfig.channel.phaseOffsetDeg}
                    onChange={(e) =>
                      setAudioConfig((prev) => ({
                        ...prev,
                        channel: {
                          ...prev.channel,
                          phaseOffsetDeg: Number(e.target.value),
                        },
                      }))
                    }
                    className="moged-slider mt-2 w-full"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <div className="flex justify-between">
                    <span>2D-DCT Quality (Q)</span>
                    <span className="font-mono text-cyan-300">
                      {videoConfig.qualityFactor}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={95}
                    step={5}
                    value={videoConfig.qualityFactor}
                    onChange={(e) =>
                      setVideoConfig((prev) => ({
                        ...prev,
                        qualityFactor: Number(e.target.value),
                      }))
                    }
                    className="moged-slider mt-2 w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between">
                    <span>Packet Drop (%)</span>
                    <span className="font-mono text-amber-300">
                      {videoConfig.channel.packetLossPct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={30}
                    step={1}
                    value={videoConfig.channel.packetLossPct}
                    onChange={(e) =>
                      setVideoConfig((prev) => ({
                        ...prev,
                        channel: {
                          ...prev.channel,
                          packetLossPct: Number(e.target.value),
                        },
                      }))
                    }
                    className="moged-slider mt-2 w-full"
                  />
                </div>
              </>
            )}
          </div>
        )}

        {isRunningSim && (
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between text-cyan-300">
              <span>{simProgressLabel || 'Processing...'}</span>
              <span className="font-mono tabular-nums">{simProgressPct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-cyan-400 transition-all"
                style={{ width: `${Math.min(100, Math.max(5, simProgressPct))}%` }}
              />
            </div>
          </div>
        )}

        {!(audioAsset || videoAsset) && (
          <div className="flex items-center gap-2 text-sm text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Upload {mediaKind} above to run DSP transmission.</span>
          </div>
        )}

        {isRunningSim ? (
          <button
            type="button"
            onClick={() => simAbortRef.current?.abort()}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-rose-500/50 bg-rose-950/40 px-4 text-base font-semibold text-rose-200 cursor-pointer"
          >
            <Square className="h-4 w-4" aria-hidden="true" />
            <span>Cancel Simulation</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={mediaKind === 'audio' ? !audioAsset : !videoAsset}
            onClick={
              mediaKind === 'audio'
                ? handleRunAudioSimulation
                : handleRunVideoSimulation
            }
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 text-base font-semibold text-slate-950 disabled:opacity-40 cursor-pointer"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>
              {mediaKind === 'audio'
                ? 'Transmit & Demodulate Audio'
                : 'Encode & Transmit Video'}
            </span>
          </button>
        )}
      </section>

      {/* Pipeline Visualization */}
      <AnimatedMediaPipeline
        kind={mediaKind}
        audioStages={mediaKind === 'audio' ? audioResult?.stages : undefined}
        videoStages={mediaKind === 'video' ? videoResult?.stages : undefined}
        isRunning={isRunningSim}
        activeProgressPct={simProgressPct}
        activeProgressLabel={simProgressLabel}
        selectedStageIdx={selectedStageIdx}
        onSelectStageIdx={setSelectedStageIdx}
      />

      {mediaKind === 'audio' && audioResult && (
        <AudioComparisonPanel result={audioResult} />
      )}
      {mediaKind === 'video' && videoResult && (
        <VideoComparisonPanel result={videoResult} />
      )}

      {/* Collapsible Process Explanation & Trade-off Lab Link */}
      <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 space-y-3">
        <button
          type="button"
          onClick={() => setShowProcessGuide((v) => !v)}
          aria-expanded={showProcessGuide}
          className="flex min-h-[44px] w-full items-center justify-between text-left text-sm font-semibold text-cyan-300 cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Stage-by-Stage Signal Explanation</span>
          </span>
          {showProcessGuide ? (
            <ChevronUp className="h-4 w-4 shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" />
          )}
        </button>

        {showProcessGuide && (
          <ProcessExplanationPanel
            kind={mediaKind}
            guides={processGuides}
            selectedStageIdx={selectedStageIdx}
            onSelectStageIdx={setSelectedStageIdx}
            audioStages={mediaKind === 'audio' ? audioResult?.stages : undefined}
            videoStages={mediaKind === 'video' ? videoResult?.stages : undefined}
          />
        )}

        <button
          type="button"
          onClick={() => onNavigate('tradeoffs')}
          className="flex min-h-[46px] w-full items-center justify-between rounded-xl border border-slate-800 bg-[#070b16] px-3.5 text-sm font-semibold text-slate-200 cursor-pointer"
        >
          <span>Compare Schemes in Trade-off Lab</span>
          <ArrowRight className="h-4 w-4 shrink-0 text-cyan-400" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
