import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { FlaskConical, Layers, Package, SlidersHorizontal } from 'lucide-react';
import { ComponentLibraryPanel } from '../../components/virtual-lab/ComponentLibraryPanel';
import { ExperimentToolbar } from '../../components/virtual-lab/ExperimentToolbar';
import { OutputPanel } from '../../components/virtual-lab/OutputPanel';
import { PropertiesPanel } from '../../components/virtual-lab/PropertiesPanel';
import { WorkbenchCanvas } from '../../components/virtual-lab/WorkbenchCanvas';
import { ExperimentLibraryView } from '../../components/virtual-lab/experiments/ExperimentLibraryView';
import { GuidedExperimentPanel } from '../../components/virtual-lab/experiments/GuidedExperimentPanel';
import { getExperimentById } from '../../content/virtualLab/experiments';
import {
  analyzeCircuitGraph,
  type CandidateConnection,
} from './circuitGraph';
import {
  completeExperimentRecord,
  evaluateExperimentMeasurements,
  getExperimentProgressRecord,
  loadExperimentsProgress,
  restartExperimentRecord,
  saveExperimentsProgress,
  saveQuestionAttempt,
  startExperimentRecord,
  toggleProcedureStep,
  updateExperimentConclusion,
  visitExperimentStep,
} from './experimentEngine';
import {
  createInitialVirtualLabState,
  virtualLabReducer,
} from './virtualLabState';
import { useRealtimeVirtualLab } from './useRealtimeVirtualLab';
import type {
  PendingConnectionDraft,
  VirtualComponentPosition,
  VirtualLabOutputTab,
  VirtualLabViewport,
  VirtualParameterValue,
} from '../../types/virtualLab';
import type { ComponentImpedanceConfig } from '../../types/virtualLabImpedance';
import type { ComponentNoiseConfig } from '../../types/virtualLabNoise';
import type { VirtualLabSimulationResult } from '../../types/virtualLabSimulation';
import type {
  ExperimentProgressRecord,
  ExperimentQuestionAttempt,
  ExperimentStepId,
  ExperimentsProgressStore,
} from '../../types/virtualLabExperiments';

type ResponsivePanelTab = 'guide' | 'library' | 'workbench' | 'properties';

interface VirtualLabViewProps {
  compactMobile?: boolean;
}

export function VirtualLabView({ compactMobile = false }: VirtualLabViewProps) {
  const [state, dispatch] = useReducer(
    virtualLabReducer,
    undefined,
    createInitialVirtualLabState
  );

  // Desktop panel collapse states
  const [showDesktopLibrary, setShowDesktopLibrary] = useState(true);
  const [showDesktopProperties, setShowDesktopProperties] = useState(true);
  const [isOutputExpanded, setIsOutputExpanded] = useState(true);

  // Tablet / mobile single-focus panel switcher (< lg)
  const [mobilePanel, setMobilePanel] = useState<ResponsivePanelTab>('workbench');
  const [activeDragType, setActiveDragType] = useState<string | null>(null);

  // Guided Experiments state (separate from general circuit workbench state)
  const [progressStore, setProgressStore] = useState<ExperimentsProgressStore>(() =>
    loadExperimentsProgress()
  );
  const [showExperimentLibrary, setShowExperimentLibrary] = useState(false);
  const [activeExperimentId, setActiveExperimentId] = useState<string | null>(null);
  const [showExperimentGuide, setShowExperimentGuide] = useState(false);

  useEffect(() => {
    saveExperimentsProgress(progressStore);
  }, [progressStore]);

  const handleCommitResult = useCallback((result: VirtualLabSimulationResult) => {
    dispatch({ type: 'COMMIT_SIMULATION_RESULT', result });
  }, []);

  const handleResetSimRuntime = useCallback(() => {
    dispatch({ type: 'RESET_SIMULATION_RUNTIME' });
  }, []);

  const realtime = useRealtimeVirtualLab({
    components: state.components,
    connections: state.connections,
    simulationResult: state.simulationResult,
    selectedProbeNodeId: state.selectedProbeNodeId,
    onCommitResult: handleCommitResult,
    onResetRuntime: handleResetSimRuntime,
  });

  const activeExperiment = useMemo(
    () => (activeExperimentId ? getExperimentById(activeExperimentId) ?? null : null),
    [activeExperimentId]
  );

  const activeProgressRecord = useMemo(
    () =>
      activeExperiment
        ? getExperimentProgressRecord(progressStore, activeExperiment.id)
        : null,
    [activeExperiment, progressStore]
  );

  const updateActiveRecord = useCallback(
    (
      experimentId: string,
      updater: (current: ExperimentProgressRecord) => ExperimentProgressRecord
    ) => {
      setProgressStore((prev) => {
        const current = getExperimentProgressRecord(prev, experimentId);
        return {
          ...prev,
          records: {
            ...prev.records,
            [experimentId]: updater(current),
          },
        };
      });
    },
    []
  );

  // Persist summary of the most recent simulation for the active experiment
  useEffect(() => {
    if (!activeExperiment || !state.simulationResult || state.simulationResult.status !== 'ok') {
      return;
    }
    const sim = state.simulationResult;
    const rows = evaluateExperimentMeasurements(activeExperiment, sim, state.components);
    const passedObjectives = rows.filter((r) => r.status === 'match').length;
    setProgressStore((prev) => {
      const current = getExperimentProgressRecord(prev, activeExperiment.id);
      if (current.lastSimulation?.executedAt === sim.executedAt) return prev;
      return {
        ...prev,
        records: {
          ...prev.records,
          [activeExperiment.id]: {
            ...current,
            lastSimulation: {
              executedAt: sim.executedAt,
              passedObjectives,
              totalObjectives: rows.length,
              sampleRateHz: sim.config.sampleRateHz,
              sampleCount: sim.config.sampleCount,
              dfHz: sim.config.dfHz,
            },
            updatedAt: Date.now(),
          },
        },
      };
    });
  }, [activeExperiment, state.components, state.simulationResult]);

  const handleStartExperiment = useCallback(
    (experimentId: string) => {
      updateActiveRecord(experimentId, (curr) =>
        startExperimentRecord(curr, experimentId)
      );
      setActiveExperimentId(experimentId);
      setShowExperimentLibrary(false);
      setShowExperimentGuide(true);
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setMobilePanel('guide');
      }
    },
    [updateActiveRecord]
  );

  const handleRestartExperiment = useCallback(
    (experimentId: string) => {
      updateActiveRecord(experimentId, (curr) => restartExperimentRecord(curr));
      setActiveExperimentId(experimentId);
      setShowExperimentLibrary(false);
      setShowExperimentGuide(true);
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setMobilePanel('guide');
      }
    },
    [updateActiveRecord]
  );

  const handleChangeExperimentStep = useCallback(
    (step: ExperimentStepId) => {
      if (!activeExperimentId) return;
      updateActiveRecord(activeExperimentId, (curr) => visitExperimentStep(curr, step));
    },
    [activeExperimentId, updateActiveRecord]
  );

  const handleToggleProcedure = useCallback(
    (index: number) => {
      if (!activeExperimentId) return;
      updateActiveRecord(activeExperimentId, (curr) => toggleProcedureStep(curr, index));
    },
    [activeExperimentId, updateActiveRecord]
  );

  const handleSaveQuestionAttempt = useCallback(
    (questionId: string, attempt: ExperimentQuestionAttempt) => {
      if (!activeExperimentId) return;
      updateActiveRecord(activeExperimentId, (curr) =>
        saveQuestionAttempt(curr, questionId, attempt)
      );
    },
    [activeExperimentId, updateActiveRecord]
  );

  const handleUpdateConclusion = useCallback(
    (text: string) => {
      if (!activeExperimentId) return;
      updateActiveRecord(activeExperimentId, (curr) => updateExperimentConclusion(curr, text));
    },
    [activeExperimentId, updateActiveRecord]
  );

  const handleMarkExperimentComplete = useCallback(() => {
    if (!activeExperimentId) return;
    updateActiveRecord(activeExperimentId, (curr) => completeExperimentRecord(curr));
  }, [activeExperimentId, updateActiveRecord]);

  const handleToggleExperimentsLibrary = useCallback(() => {
    setShowExperimentLibrary((prev) => !prev);
  }, []);

  const handleToggleExperimentGuide = useCallback(() => {
    setShowExperimentGuide((prev) => {
      const next = !prev;
      if (next && typeof window !== 'undefined' && window.innerWidth < 1024) {
        setMobilePanel('guide');
      } else if (!next && mobilePanel === 'guide') {
        setMobilePanel('workbench');
      }
      return next;
    });
  }, [mobilePanel]);

  const handleExitGuide = useCallback(() => {
    setShowExperimentGuide(false);
    if (mobilePanel === 'guide') setMobilePanel('workbench');
  }, [mobilePanel]);

  const selectedComponent =
    state.components.find((c) => c.id === state.selectedComponentId) ?? null;
  const selectedConnection =
    state.connections.find((c) => c.id === state.selectedConnectionId) ?? null;

  const graphAnalysis = useMemo(
    () => analyzeCircuitGraph(state.components, state.connections),
    [state.components, state.connections]
  );

  const handleAddComponent = useCallback(
    (definitionType: string) => {
      const anchorCenter = {
        x: Math.round(-state.viewport.panX / state.viewport.zoom),
        y: Math.round(-state.viewport.panY / state.viewport.zoom),
      };
      dispatch({ type: 'ADD_COMPONENT', definitionType, anchorCenter });
      // On small screens, jump straight to workbench so user sees placed component
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setMobilePanel('workbench');
      }
    },
    [state.viewport.panX, state.viewport.panY, state.viewport.zoom]
  );

  const handleAddComponentAt = useCallback(
    (definitionType: string, position: VirtualComponentPosition) => {
      dispatch({ type: 'ADD_COMPONENT', definitionType, position });
    },
    []
  );

  const handleSelectComponent = useCallback((componentId: string | null) => {
    dispatch({ type: 'SELECT_COMPONENT', componentId });
  }, []);

  const handleSelectConnection = useCallback((connectionId: string | null) => {
    dispatch({ type: 'SELECT_CONNECTION', connectionId });
  }, []);

  const handleStartConnection = useCallback((draft: PendingConnectionDraft) => {
    dispatch({ type: 'START_CONNECTION', draft });
  }, []);

  const handleCancelConnection = useCallback(() => {
    dispatch({ type: 'CANCEL_CONNECTION' });
  }, []);

  const handleCreateConnection = useCallback((connection: CandidateConnection) => {
    dispatch({ type: 'ADD_CONNECTION', connection });
  }, []);

  const handleDeleteConnection = useCallback((connectionId: string) => {
    dispatch({ type: 'DELETE_CONNECTION', connectionId });
  }, []);

  const handleMoveComponent = useCallback(
    (componentId: string, position: VirtualComponentPosition, snap?: boolean) => {
      dispatch({ type: 'MOVE_COMPONENT', componentId, position, snap });
    },
    []
  );

  const handleUpdateParam = useCallback(
    (componentId: string, paramId: string, value: VirtualParameterValue) => {
      dispatch({ type: 'UPDATE_COMPONENT_PARAM', componentId, paramId, value });
    },
    []
  );

  const handleUpdateImpedance = useCallback(
    (componentId: string, impedance: ComponentImpedanceConfig) => {
      dispatch({ type: 'UPDATE_COMPONENT_IMPEDANCE', componentId, impedance });
    },
    []
  );

  const handleUpdateNoise = useCallback(
    (componentId: string, noise: ComponentNoiseConfig) => {
      dispatch({ type: 'UPDATE_COMPONENT_NOISE', componentId, noise });
    },
    []
  );

  const handleRenameComponent = useCallback(
    (componentId: string, displayName: string) => {
      dispatch({ type: 'RENAME_COMPONENT', componentId, displayName });
    },
    []
  );

  const handleResetParams = useCallback((componentId: string) => {
    dispatch({ type: 'RESET_COMPONENT_PARAMS', componentId });
  }, []);

  const handleDuplicateComponent = useCallback((componentId: string) => {
    dispatch({ type: 'DUPLICATE_COMPONENT', componentId });
  }, []);

  const handleDeleteComponent = useCallback((componentId: string) => {
    dispatch({ type: 'DELETE_COMPONENT', componentId });
  }, []);

  const handleChangeViewport = useCallback(
    (viewport: Partial<VirtualLabViewport>) => {
      dispatch({ type: 'SET_VIEWPORT', viewport });
    },
    []
  );

  const handleResetViewport = useCallback(() => {
    dispatch({ type: 'RESET_VIEWPORT' });
  }, []);

  const handleToggleGridSnap = useCallback(() => {
    dispatch({ type: 'TOGGLE_GRID_SNAP' });
  }, []);

  const handleSelectOutputTab = useCallback((tab: VirtualLabOutputTab) => {
    dispatch({ type: 'SET_OUTPUT_TAB', tab });
  }, []);

  const handleSelectProbeNode = useCallback((nodeId: string) => {
    dispatch({ type: 'SET_PROBE_NODE', nodeId });
  }, []);

  const handleInspectOutput = useCallback(
    (tab: VirtualLabOutputTab, probeNodeId?: string) => {
      if (probeNodeId) dispatch({ type: 'SET_PROBE_NODE', nodeId: probeNodeId });
      dispatch({ type: 'SET_OUTPUT_TAB', tab });
      setIsOutputExpanded(true);
    },
    []
  );

  const handleRun = useCallback(() => {
    realtime.runAndStartLive();
    setIsOutputExpanded(true);
  }, [realtime]);

  const handleResetSimulation = useCallback(() => {
    realtime.resetSimulation();
  }, [realtime]);

  const handleResetWorkspace = useCallback(() => {
    realtime.resetSimulation();
    dispatch({ type: 'RESET_WORKSPACE' });
  }, [realtime]);

  const handleClearWorkspace = useCallback(() => {
    realtime.resetSimulation();
    dispatch({ type: 'CLEAR_WORKSPACE' });
  }, [realtime]);

  const handleClearMessages = useCallback(() => {
    dispatch({ type: 'CLEAR_MESSAGES' });
  }, []);

  const mobileTabs = useMemo(() => {
    const base: Array<{
      id: ResponsivePanelTab;
      label: string;
      icon: typeof Package;
    }> = [
      { id: 'library', label: 'Library', icon: Package },
      { id: 'workbench', label: 'Workbench', icon: Layers },
      {
        id: 'properties',
        label: selectedComponent || selectedConnection ? 'Properties •' : 'Properties',
        icon: SlidersHorizontal,
      },
    ];
    if (activeExperiment && showExperimentGuide) {
      return [{ id: 'guide' as const, label: 'Guide', icon: FlaskConical }, ...base];
    }
    return base;
  }, [activeExperiment, selectedComponent, selectedConnection, showExperimentGuide]);

  return (
    <div
      className={
        compactMobile
          ? 'flex flex-col overflow-hidden rounded-2xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] shadow-sm'
          : 'mx-auto flex w-full max-w-[1680px] flex-col lg:h-[calc(100vh-5rem)] lg:min-h-[660px] px-0 sm:px-3 lg:px-4 pt-2 sm:pt-3 pb-3'
      }
    >
      <div
        className={
          compactMobile
            ? 'flex flex-col overflow-hidden'
            : 'flex flex-1 min-h-0 flex-col overflow-hidden sm:rounded-2xl border-y sm:border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] shadow-sm'
        }
      >
        {/* Top Experiment Control Bar */}
        <ExperimentToolbar
          componentCount={state.components.length}
          connectionCount={state.connections.length}
          cycleCount={graphAnalysis.cycles.length}
          openRequiredCount={graphAnalysis.incompleteRequiredInputs.length}
          runState={state.runState}
          realtimeStatus={realtime.snapshot.status}
          realtimeIsUpdating={realtime.snapshot.isUpdating}
          realtimeSpeed={realtime.snapshot.speed}
          simTimeSec={realtime.snapshot.simTimeSec}
          showLibrary={showDesktopLibrary}
          showProperties={showDesktopProperties}
          activeExperimentLabel={activeExperiment?.shortTitle ?? null}
          showExperimentGuide={showExperimentGuide}
          isLibraryOpen={showExperimentLibrary}
          onOpenExperiments={handleToggleExperimentsLibrary}
          onToggleExperimentGuide={handleToggleExperimentGuide}
          onToggleLibrary={() => setShowDesktopLibrary((prev) => !prev)}
          onToggleProperties={() => setShowDesktopProperties((prev) => !prev)}
          onRun={handleRun}
          onTogglePlayPause={realtime.togglePlay}
          onResetSimulation={handleResetSimulation}
          onChangeSpeed={realtime.setSpeed}
          onReset={handleResetWorkspace}
          onClear={handleClearWorkspace}
        />

        {showExperimentLibrary ? (
          <ExperimentLibraryView
            progressStore={progressStore}
            onStartExperiment={handleStartExperiment}
            onRestartExperiment={handleRestartExperiment}
            onBackToSandbox={() => setShowExperimentLibrary(false)}
          />
        ) : (
          <>
            {/* Responsive Panel Switcher (Tablet & Mobile < lg) */}
            <div
              className={`grid ${
                mobileTabs.length === 4 ? 'grid-cols-4' : 'grid-cols-3'
              } border-b border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] p-1 lg:hidden`}
              role="tablist"
              aria-label="Virtual Lab workspace panes"
            >
              {mobileTabs.map((pane) => {
                const Icon = pane.icon;
                const active = mobilePanel === pane.id;
                return (
                  <button
                    key={pane.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMobilePanel(pane.id)}
                    className={`inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[var(--ml-bg-surface)] text-[var(--ml-accent-text)] shadow-sm'
                        : 'text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{pane.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Main Laboratory Layout (with optional docked Guided Experiment panel) */}
            <div className="flex flex-1 min-h-0 overflow-hidden">
              {/* Optional Docked Guided Experiment Panel */}
              {activeExperiment && activeProgressRecord && showExperimentGuide && (
                <div
                  className={`${
                    mobilePanel === 'guide' ? 'flex w-full h-[520px]' : 'hidden'
                  } lg:flex lg:w-[320px] xl:w-[356px] lg:h-auto shrink-0 lg:border-r border-[var(--ml-border)]`}
                >
                  <GuidedExperimentPanel
                    experiment={activeExperiment}
                    progress={activeProgressRecord}
                    components={state.components}
                    connections={state.connections}
                    simulationResult={state.simulationResult}
                    onChangeStep={handleChangeExperimentStep}
                    onToggleProcedureStep={handleToggleProcedure}
                    onUpdateParam={handleUpdateParam}
                    onRunSimulation={handleRun}
                    onInspectOutput={handleInspectOutput}
                    onSaveQuestionAttempt={handleSaveQuestionAttempt}
                    onUpdateConclusion={handleUpdateConclusion}
                    onMarkComplete={handleMarkExperimentComplete}
                    onRestart={() => handleRestartExperiment(activeExperiment.id)}
                    onOpenLibrary={() => setShowExperimentLibrary(true)}
                    onExitGuide={handleExitGuide}
                    onOpenComponentLibrary={() => setMobilePanel('library')}
                    className="w-full"
                  />
                </div>
              )}

              {/* Left: Equipment Library */}
              <div
                className={`${
                  mobilePanel === 'library' ? 'flex w-full h-[460px]' : 'hidden'
                } ${
                  showDesktopLibrary ? 'lg:flex lg:w-[240px] xl:w-[264px] lg:h-auto' : 'lg:hidden'
                } shrink-0 lg:border-r border-[var(--ml-border)]`}
              >
                <ComponentLibraryPanel
                  onAddComponent={handleAddComponent}
                  activeDragType={activeDragType}
                  onDragTypeChange={setActiveDragType}
                  className="w-full"
                />
              </div>

              {/* Center: Interactive Workbench */}
              <div
                className={`${
                  mobilePanel === 'workbench' ? 'flex' : 'hidden'
                } lg:flex flex-1 min-w-0 min-h-0 flex-col`}
              >
                <WorkbenchCanvas
                  components={state.components}
                  connections={state.connections}
                  selectedComponentId={state.selectedComponentId}
                  selectedConnectionId={state.selectedConnectionId}
                  pendingConnection={state.pendingConnection}
                  graphAnalysis={graphAnalysis}
                  viewport={state.viewport}
                  gridSnapEnabled={state.gridSnapEnabled}
                  activeDragType={activeDragType}
                  onDragTypeChange={setActiveDragType}
                  onSelectComponent={handleSelectComponent}
                  onSelectConnection={handleSelectConnection}
                  onStartConnection={handleStartConnection}
                  onCancelConnection={handleCancelConnection}
                  onCreateConnection={handleCreateConnection}
                  onDeleteConnection={handleDeleteConnection}
                  onAddComponentAt={handleAddComponentAt}
                  onMoveComponent={handleMoveComponent}
                  onDuplicateComponent={handleDuplicateComponent}
                  onDeleteComponent={handleDeleteComponent}
                  onChangeViewport={handleChangeViewport}
                  onResetViewport={handleResetViewport}
                  onToggleGridSnap={handleToggleGridSnap}
                  onQuickAddStarter={handleAddComponent}
                />
              </div>

              {/* Right: Properties Panel */}
              <div
                className={`${
                  mobilePanel === 'properties' ? 'flex w-full h-[460px]' : 'hidden'
                } ${
                  showDesktopProperties ? 'lg:flex lg:w-[260px] xl:w-[288px] lg:h-auto' : 'lg:hidden'
                } shrink-0 lg:border-l border-[var(--ml-border)]`}
              >
                <PropertiesPanel
                  components={state.components}
                  connections={state.connections}
                  selectedComponent={selectedComponent}
                  selectedConnection={selectedConnection}
                  graphAnalysis={graphAnalysis}
                  totalComponentCount={state.components.length}
                  onUpdateParam={handleUpdateParam}
                  onUpdateImpedance={handleUpdateImpedance}
                  onUpdateNoise={handleUpdateNoise}
                  onRenameComponent={handleRenameComponent}
                  onResetParams={handleResetParams}
                  onDuplicateComponent={handleDuplicateComponent}
                  onDeleteComponent={handleDeleteComponent}
                  onDeleteConnection={handleDeleteConnection}
                  className="w-full"
                />
              </div>
            </div>

            {/* Bottom: Collapsible Output & Measurement Area */}
            <OutputPanel
              activeTab={state.activeOutputTab}
              isExpanded={isOutputExpanded}
              messages={state.messages}
              simulationResult={realtime.displayResult}
              selectedProbeNodeId={state.selectedProbeNodeId}
              scopeFrame={realtime.scopeFrame}
              oscControls={realtime.oscControls}
              onUpdateOscControls={realtime.updateOscControls}
              onSetSweepMode={realtime.setSweepMode}
              onArmSingleTrigger={realtime.armSingleTrigger}
              liveSpectrumFrame={realtime.liveSpectrumFrame}
              specControls={realtime.specControls}
              onUpdateSpecControls={realtime.updateSpecControls}
              isStale={realtime.snapshot.isStale}
              isUpdating={realtime.snapshot.isUpdating}
              errorMessage={realtime.snapshot.errorMessage}
              components={state.components}
              connections={state.connections}
              experimentId={activeExperiment?.id ?? null}
              experimentName={activeExperiment?.title ?? null}
              studentConclusion={activeProgressRecord?.conclusionText ?? ''}
              onSelectProbeNode={handleSelectProbeNode}
              onSelectTab={handleSelectOutputTab}
              onToggleExpand={() => setIsOutputExpanded((prev) => !prev)}
              onClearMessages={handleClearMessages}
            />
          </>
        )}
      </div>
    </div>
  );
}
