import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FlaskConical, Layers, Package, SlidersHorizontal, X } from 'lucide-react';
import { ComponentHelpCard } from '../../components/virtual-lab/ComponentHelpCard';
import { ComponentLibraryPanel } from '../../components/virtual-lab/ComponentLibraryPanel';
import { ExperimentToolbar } from '../../components/virtual-lab/ExperimentToolbar';
import { OnboardingChecklist } from '../../components/virtual-lab/OnboardingChecklist';
import { OutputPanel } from '../../components/virtual-lab/OutputPanel';
import { PropertiesPanel } from '../../components/virtual-lab/PropertiesPanel';
import { WorkbenchCanvas } from '../../components/virtual-lab/WorkbenchCanvas';
import { CircuitDesignsLibraryView } from '../../components/virtual-lab/designs/CircuitDesignsLibraryView';
import {
  SaveDesignModal,
  type SaveDesignModalMode,
} from '../../components/virtual-lab/designs/SaveDesignModal';
import {
  UnsavedChangesDialog,
  ValidationDiagnosticsDialog,
} from '../../components/virtual-lab/designs/UnsavedChangesDialog';
import { ExperimentLibraryView } from '../../components/virtual-lab/experiments/ExperimentLibraryView';
import { GuidedExperimentPanel } from '../../components/virtual-lab/experiments/GuidedExperimentPanel';
import { getComponentDefinition } from '../../content/virtualLab/componentRegistry';
import { getExperimentById } from '../../content/virtualLab/experiments';
import {
  deriveOnboardingSteps,
  loadLearningMode,
  loadOnboardingState,
  saveLearningMode,
  saveOnboardingState,
  type OnboardingStateV1,
} from './learningExperience';
import {
  loadWorkspaceLayoutPreferences,
  saveWorkspaceLayoutPreferences,
} from './workspaceLayout';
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
  buildSafeExportFilename,
  computeDesignSignature,
  createCircuitDesign,
  createEmptyDesignsStore,
  deleteCircuitDesign,
  duplicateCircuitDesign,
  ensureUniqueImportedTitle,
  instantiateTemplateAsCopy,
  loadDesignsStore,
  prepareRestoredWorkspace,
  saveDesignsStore,
  serializeDesignForExport,
  serializeWorkspaceToSnapshot,
  updateCircuitDesign,
  validateCircuitDesign,
  validateCircuitDesignImport,
  validateCircuitDesignSnapshot,
} from './designEngine';
import {
  canRedo,
  canUndo,
  createInitialStateWithHistory,
  getRedoLabel,
  getUndoLabel,
  resolveHistoryShortcut,
  virtualLabHistoryReducer,
} from './undoRedo';
import { handleRovingTabKeyDown } from '../../utils/a11y';
import {
  deriveSimulationLifecyclePhase,
  resolveOutputPanelVisibility,
} from './outputLifecycle';
import { useRealtimeVirtualLab } from './useRealtimeVirtualLab';
import type {
  LearningMode,
  PendingConnectionDraft,
  VirtualComponentPosition,
  VirtualLabOutputTab,
  VirtualLabViewport,
  VirtualParameterValue,
} from '../../types/virtualLab';
import {
  MAX_DESIGN_IMPORT_BYTES,
  type ActiveDesignContext,
  type CircuitDesignCategory,
  type CircuitDesignValidationIssue,
  type CircuitDesignsStore,
  type CircuitTemplateDefinition,
  type VirtualLabCircuitDesign,
} from '../../types/virtualLabDesigns';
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
  isFocusMode?: boolean;
  onToggleFocusMode?: () => void;
  onExitFocusMode?: () => void;
}

export function VirtualLabView({
  compactMobile = false,
  isFocusMode: controlledFocusMode,
  onToggleFocusMode,
  onExitFocusMode,
}: VirtualLabViewProps) {
  const [historyState, dispatch] = useReducer(
    (prev: Parameters<typeof virtualLabHistoryReducer>[0], action: Parameters<typeof virtualLabHistoryReducer>[1]) =>
      virtualLabHistoryReducer(prev, action),
    undefined,
    () => createInitialStateWithHistory()
  );
  const state = historyState.workspace;
  const history = historyState.history;

  // Desktop panel collapse & output drawer states (persisted safely in localStorage)
  const [initialLayoutPrefs] = useState(() => loadWorkspaceLayoutPreferences());
  const [showDesktopLibrary, setShowDesktopLibrary] = useState(initialLayoutPrefs.showLibrary);
  const [showDesktopProperties, setShowDesktopProperties] = useState(initialLayoutPrefs.showProperties);
  const [isOutputExpanded, setIsOutputExpanded] = useState(initialLayoutPrefs.outputExpanded);
  const [localFocusMode, setLocalFocusMode] = useState(false);

  const isFocusMode = controlledFocusMode ?? localFocusMode;
  const handleToggleFocusMode = useCallback(() => {
    if (onToggleFocusMode) {
      onToggleFocusMode();
    } else {
      setLocalFocusMode((prev) => !prev);
    }
  }, [onToggleFocusMode]);
  const handleExitFocusMode = useCallback(() => {
    if (onExitFocusMode) {
      onExitFocusMode();
    } else {
      setLocalFocusMode(false);
    }
  }, [onExitFocusMode]);

  useEffect(() => {
    saveWorkspaceLayoutPreferences({
      version: 1,
      showLibrary: showDesktopLibrary,
      showProperties: showDesktopProperties,
      outputExpanded: isOutputExpanded,
    });
  }, [showDesktopLibrary, showDesktopProperties, isOutputExpanded]);

  // Tablet / mobile single-focus panel switcher (< lg)
  const [mobilePanel, setMobilePanel] = useState<ResponsivePanelTab>('workbench');
  const [activeDragType, setActiveDragType] = useState<string | null>(null);

  // Global progressive learning mode & first-time user onboarding (persisted independently)
  const [learningMode, setLearningMode] = useState<LearningMode>(() => loadLearningMode());
  const [onboardingState, setOnboardingState] = useState<OnboardingStateV1>(() =>
    loadOnboardingState()
  );
  const [helpComponentType, setHelpComponentType] = useState<string | null>(null);
  const [showChecklistOnEmpty, setShowChecklistOnEmpty] = useState(false);

  // Output panel lifecycle UI flags (derived from solver state, never duplicating simulation data)
  const [hasEverSucceeded, setHasEverSucceeded] = useState(false);
  const [wasExplicitlyReset, setWasExplicitlyReset] = useState(false);
  const [userManuallyOpenedOutput, setUserManuallyOpenedOutput] = useState(false);
  const [isRfToolsOpen, setIsRfToolsOpen] = useState(false);

  useEffect(() => {
    saveLearningMode(learningMode);
  }, [learningMode]);

  useEffect(() => {
    saveOnboardingState(onboardingState);
  }, [onboardingState]);

  const helpComponentDefinition = useMemo(
    () => (helpComponentType ? getComponentDefinition(helpComponentType) ?? null : null),
    [helpComponentType]
  );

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

  // ── Saveable Circuit Designs & Built-in Templates (independent storage) ──
  const [initialDesignsLoad] = useState(() => loadDesignsStore());
  const [designsStore, setDesignsStore] = useState<CircuitDesignsStore>(
    () => initialDesignsLoad.value ?? createEmptyDesignsStore()
  );
  const [designsStorageWarning, setDesignsStorageWarning] = useState<string | null>(
    () => initialDesignsLoad.warning ?? (initialDesignsLoad.ok ? null : initialDesignsLoad.error ?? null)
  );
  const [showDesignsLibrary, setShowDesignsLibrary] = useState(false);
  const [activeDesign, setActiveDesign] = useState<ActiveDesignContext | null>(null);
  const [saveModalState, setSaveModalState] = useState<{
    mode: SaveDesignModalMode;
    targetDesign: VirtualLabCircuitDesign | null;
    errorMessage: string | null;
  } | null>(null);
  const [pendingDeleteDesign, setPendingDeleteDesign] = useState<VirtualLabCircuitDesign | null>(
    null
  );
  const [pendingReplaceAction, setPendingReplaceAction] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    run: () => void;
  } | null>(null);
  const [diagnosticsDialog, setDiagnosticsDialog] = useState<{
    title: string;
    summary: string;
    issues: CircuitDesignValidationIssue[];
  } | null>(null);
  const [designFeedback, setDesignFeedback] = useState<{
    severity: 'success' | 'error';
    message: string;
  } | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showFeedback = useCallback((severity: 'success' | 'error', message: string) => {
    setDesignFeedback({ severity, message });
    if (feedbackTimerRef.current !== null) {
      clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = setTimeout(() => {
      feedbackTimerRef.current = null;
      setDesignFeedback(null);
    }, 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const currentSnapshot = useMemo(
    () => serializeWorkspaceToSnapshot(state),
    [state.components, state.connections, state.gridSnapEnabled, state.viewport]
  );

  const currentSignature = useMemo(
    () => computeDesignSignature(currentSnapshot),
    [currentSnapshot]
  );

  const hasUnsavedChanges = useMemo(() => {
    if (activeDesign) {
      return currentSignature !== activeDesign.savedSignature;
    }
    return state.components.length > 0 || state.connections.length > 0;
  }, [activeDesign, currentSignature, state.components.length, state.connections.length]);

  const persistDesignsUpdate = useCallback(
    (nextDesigns: VirtualLabCircuitDesign[]): { ok: boolean; error?: string } => {
      const nextStore: CircuitDesignsStore = {
        version: designsStore.version,
        designs: nextDesigns,
      };
      const saveRes = saveDesignsStore(nextStore);
      if (!saveRes.ok) {
        setDesignsStorageWarning(saveRes.error ?? 'Failed to save designs locally.');
        return { ok: false, error: saveRes.error };
      }
      setDesignsStore(nextStore);
      setDesignsStorageWarning(null);
      return { ok: true };
    },
    [designsStore.version]
  );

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

  // Track first successful simulation in this workspace session so OutputPanel
  // auto-reveals once without overriding subsequent deliberate user collapses.
  useEffect(() => {
    if (realtime.displayResult?.status === 'ok') {
      setWasExplicitlyReset(false);
      if (!hasEverSucceeded) {
        setHasEverSucceeded(true);
        setIsOutputExpanded(true);
      }
    }
  }, [realtime.displayResult?.status, hasEverSucceeded]);

  const lifecyclePhase = useMemo(
    () =>
      deriveSimulationLifecyclePhase({
        displayResult: realtime.displayResult,
        isUpdating: realtime.snapshot.isUpdating,
        isStale: realtime.snapshot.isStale,
        errorMessage: realtime.snapshot.errorMessage,
        wasExplicitlyReset,
      }),
    [
      realtime.displayResult,
      realtime.snapshot.errorMessage,
      realtime.snapshot.isStale,
      realtime.snapshot.isUpdating,
      wasExplicitlyReset,
    ]
  );

  const outputVisibility = useMemo(
    () =>
      resolveOutputPanelVisibility({
        phase: lifecyclePhase,
        hasEverSucceeded,
        outputExpandedPreference: isOutputExpanded,
        userManuallyOpened: userManuallyOpenedOutput,
        isRfToolsOpen,
      }),
    [
      hasEverSucceeded,
      isOutputExpanded,
      isRfToolsOpen,
      lifecyclePhase,
      userManuallyOpenedOutput,
    ]
  );

  const isRfDrawerExpanded =
    outputVisibility.visible &&
    outputVisibility.expanded &&
    state.activeOutputTab === 'rf-analysis';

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
    setShowDesignsLibrary(false);
    setShowExperimentLibrary((prev) => !prev);
  }, []);

  const handleToggleDesignsLibrary = useCallback(() => {
    setShowExperimentLibrary(false);
    setShowDesignsLibrary((prev) => !prev);
  }, []);

  const handleOpenSaveDesignModal = useCallback(() => {
    if (state.components.length === 0) return;
    if (activeDesign?.id) {
      const existing = designsStore.designs.find((d) => d.metadata.id === activeDesign.id) ?? null;
      if (existing) {
        setSaveModalState({
          mode: 'update-existing',
          targetDesign: existing,
          errorMessage: null,
        });
        return;
      }
    }
    setSaveModalState({
      mode: 'save-new',
      targetDesign: null,
      errorMessage: null,
    });
  }, [activeDesign, designsStore.designs, state.components.length]);

  const handleOpenSaveAsModal = useCallback(() => {
    if (state.components.length === 0) return;
    setSaveModalState({
      mode: 'save-as',
      targetDesign: null,
      errorMessage: null,
    });
  }, [state.components.length]);

  const handleSubmitSaveModal = useCallback(
    (payload: { title: string; description: string; category: CircuitDesignCategory }) => {
      if (!saveModalState) return;
      const { mode, targetDesign } = saveModalState;

      if (mode === 'edit-metadata' && targetDesign) {
        const updated = updateCircuitDesign(targetDesign, {
          title: payload.title,
          description: payload.description,
          category: payload.category,
        });
        if (!updated.ok || !updated.value) {
          setSaveModalState({
            ...saveModalState,
            errorMessage: updated.error ?? 'Could not update design metadata.',
          });
          return;
        }
        const nextList = designsStore.designs.map((d) =>
          d.metadata.id === targetDesign.metadata.id ? updated.value! : d
        );
        const persisted = persistDesignsUpdate(nextList);
        if (!persisted.ok) {
          setSaveModalState({
            ...saveModalState,
            errorMessage: persisted.error ?? 'Unable to persist changes.',
          });
          return;
        }
        if (activeDesign?.id === targetDesign.metadata.id) {
          setActiveDesign({
            ...activeDesign,
            title: updated.value.metadata.title,
            description: updated.value.metadata.description,
            category: updated.value.metadata.category,
          });
        }
        setSaveModalState(null);
        showFeedback('success', `Updated "${updated.value.metadata.title}".`);
        return;
      }

      if (mode === 'update-existing' && targetDesign) {
        const updated = updateCircuitDesign(targetDesign, {
          title: payload.title,
          description: payload.description,
          category: payload.category,
          snapshot: currentSnapshot,
        });
        if (!updated.ok || !updated.value) {
          setSaveModalState({
            ...saveModalState,
            errorMessage: updated.error ?? 'Current circuit failed validation.',
          });
          return;
        }
        const nextList = designsStore.designs.map((d) =>
          d.metadata.id === targetDesign.metadata.id ? updated.value! : d
        );
        const persisted = persistDesignsUpdate(nextList);
        if (!persisted.ok) {
          setSaveModalState({
            ...saveModalState,
            errorMessage: persisted.error ?? 'Unable to overwrite saved design.',
          });
          return;
        }
        setActiveDesign({
          id: updated.value.metadata.id,
          title: updated.value.metadata.title,
          description: updated.value.metadata.description,
          category: updated.value.metadata.category,
          sourceTemplateId: updated.value.metadata.sourceTemplateId,
          savedSignature: computeDesignSignature(updated.value.snapshot),
        });
        setSaveModalState(null);
        showFeedback('success', `Saved changes to "${updated.value.metadata.title}".`);
        return;
      }

      // save-new or save-as
      const created = createCircuitDesign({
        title: payload.title,
        description: payload.description,
        category: payload.category,
        snapshot: currentSnapshot,
        sourceTemplateId: activeDesign?.sourceTemplateId,
      });
      if (!created.ok || !created.value) {
        setSaveModalState({
          ...saveModalState,
          errorMessage: created.error ?? 'Current circuit failed validation.',
        });
        return;
      }
      const nextList = [created.value, ...designsStore.designs];
      const persisted = persistDesignsUpdate(nextList);
      if (!persisted.ok) {
        setSaveModalState({
          ...saveModalState,
          errorMessage: persisted.error ?? 'Unable to save circuit design.',
        });
        return;
      }
      setActiveDesign({
        id: created.value.metadata.id,
        title: created.value.metadata.title,
        description: created.value.metadata.description,
        category: created.value.metadata.category,
        sourceTemplateId: created.value.metadata.sourceTemplateId,
        savedSignature: computeDesignSignature(created.value.snapshot),
      });
      setSaveModalState(null);
      showFeedback('success', `Saved "${created.value.metadata.title}" to your library.`);
    },
    [
      activeDesign,
      currentSnapshot,
      designsStore.designs,
      persistDesignsUpdate,
      saveModalState,
      showFeedback,
    ]
  );

  const performRestoreDesign = useCallback(
    (design: VirtualLabCircuitDesign) => {
      const validation = validateCircuitDesign(design);
      if (!validation.valid || !validation.sanitizedDesign) {
        setDiagnosticsDialog({
          title: 'Cannot Open Circuit Design',
          summary: `"${design.metadata.title}" failed validation. Your current workbench was left untouched.`,
          issues: validation.issues,
        });
        return;
      }

      const safeDesign = validation.sanitizedDesign;
      const prepared = prepareRestoredWorkspace(safeDesign.snapshot);

      realtime.resetSimulation();
      setHasEverSucceeded(false);
      setWasExplicitlyReset(false);
      setUserManuallyOpenedOutput(false);
      setIsRfToolsOpen(false);
      dispatch({
        type: 'RESTORE_CIRCUIT_DESIGN',
        title: safeDesign.metadata.title,
        sourceLabel: 'saved design',
        components: prepared.components,
        connections: prepared.connections,
        gridSnapEnabled: prepared.gridSnapEnabled,
        viewport: prepared.viewport,
        nextSequence: prepared.nextSequence,
        nextConnectionSequence: prepared.nextConnectionSequence,
      });
      setActiveDesign({
        id: safeDesign.metadata.id,
        title: safeDesign.metadata.title,
        description: safeDesign.metadata.description,
        category: safeDesign.metadata.category,
        sourceTemplateId: safeDesign.metadata.sourceTemplateId,
        savedSignature: computeDesignSignature(safeDesign.snapshot),
      });
      setShowDesignsLibrary(false);
      setShowExperimentLibrary(false);
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setMobilePanel('workbench');
      }

      if (validation.issues.length > 0) {
        setDiagnosticsDialog({
          title: 'Design Opened With Warnings',
          summary: `"${safeDesign.metadata.title}" was restored with advisory warnings.`,
          issues: validation.issues,
        });
      } else {
        showFeedback('success', `Opened "${safeDesign.metadata.title}". Press Run / Play to simulate.`);
      }
    },
    [realtime, showFeedback]
  );

  const handleRequestOpenDesign = useCallback(
    (design: VirtualLabCircuitDesign) => {
      if (hasUnsavedChanges) {
        setPendingReplaceAction({
          title: 'Replace unsaved circuit?',
          message: `You have unsaved changes on the workbench. Opening "${design.metadata.title}" will replace the current circuit.`,
          confirmLabel: 'Discard & Open',
          run: () => performRestoreDesign(design),
        });
        return;
      }
      performRestoreDesign(design);
    },
    [hasUnsavedChanges, performRestoreDesign]
  );

  const performRestoreTemplate = useCallback(
    (template: CircuitTemplateDefinition) => {
      const validation = validateCircuitDesignSnapshot(template.snapshot);
      if (!validation.valid || !validation.sanitizedSnapshot) {
        setDiagnosticsDialog({
          title: 'Template Validation Failed',
          summary: `Built-in template "${template.title}" could not be validated.`,
          issues: validation.issues,
        });
        return;
      }

      const copySnapshot = instantiateTemplateAsCopy({
        ...template,
        snapshot: validation.sanitizedSnapshot,
      });
      const prepared = prepareRestoredWorkspace(copySnapshot);

      realtime.resetSimulation();
      setHasEverSucceeded(false);
      setWasExplicitlyReset(false);
      setUserManuallyOpenedOutput(false);
      setIsRfToolsOpen(false);
      dispatch({
        type: 'RESTORE_CIRCUIT_DESIGN',
        title: template.shortTitle,
        sourceLabel: 'editable template copy',
        components: prepared.components,
        connections: prepared.connections,
        gridSnapEnabled: prepared.gridSnapEnabled,
        viewport: prepared.viewport,
        nextSequence: prepared.nextSequence,
        nextConnectionSequence: prepared.nextConnectionSequence,
      });
      // Template opens as an unsaved editable copy (id: null) so saving creates a new design
      setActiveDesign({
        id: null,
        title: template.shortTitle,
        description: template.description,
        category: template.category,
        sourceTemplateId: template.id,
        savedSignature: computeDesignSignature(copySnapshot),
      });
      setShowDesignsLibrary(false);
      setShowExperimentLibrary(false);
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setMobilePanel('workbench');
      }
      showFeedback(
        'success',
        `Loaded editable copy of "${template.shortTitle}". Click Save to keep your version.`
      );
    },
    [realtime, showFeedback]
  );

  const handleRequestOpenTemplate = useCallback(
    (template: CircuitTemplateDefinition) => {
      if (hasUnsavedChanges) {
        setPendingReplaceAction({
          title: 'Replace unsaved circuit?',
          message: `You have unsaved changes on the workbench. Opening an editable copy of "${template.title}" will replace the current circuit.`,
          confirmLabel: 'Discard & Open Template',
          run: () => performRestoreTemplate(template),
        });
        return;
      }
      performRestoreTemplate(template);
    },
    [hasUnsavedChanges, performRestoreTemplate]
  );

  const handleDuplicateSavedDesign = useCallback(
    (design: VirtualLabCircuitDesign) => {
      const copy = duplicateCircuitDesign(design, designsStore.designs);
      const persisted = persistDesignsUpdate([copy, ...designsStore.designs]);
      if (!persisted.ok) {
        showFeedback('error', persisted.error ?? 'Could not duplicate design.');
        return;
      }
      showFeedback('success', `Duplicated as "${copy.metadata.title}".`);
    },
    [designsStore.designs, persistDesignsUpdate, showFeedback]
  );

  const handleEditSavedDesign = useCallback((design: VirtualLabCircuitDesign) => {
    setSaveModalState({
      mode: 'edit-metadata',
      targetDesign: design,
      errorMessage: null,
    });
  }, []);

  const handleConfirmDeleteDesign = useCallback(() => {
    if (!pendingDeleteDesign) return;
    const target = pendingDeleteDesign;
    const nextList = deleteCircuitDesign(designsStore.designs, target.metadata.id);
    const persisted = persistDesignsUpdate(nextList);
    setPendingDeleteDesign(null);
    if (!persisted.ok) {
      showFeedback('error', persisted.error ?? 'Could not delete saved design.');
      return;
    }
    if (activeDesign?.id === target.metadata.id) {
      setActiveDesign((prev) => (prev ? { ...prev, id: null } : null));
    }
    showFeedback('success', `Deleted "${target.metadata.title}".`);
  }, [activeDesign?.id, designsStore.designs, pendingDeleteDesign, persistDesignsUpdate, showFeedback]);

  const handleExportSavedDesign = useCallback(
    (design: VirtualLabCircuitDesign) => {
      try {
        const json = serializeDesignForExport(design);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = buildSafeExportFilename(design.metadata.title);
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showFeedback('success', `Exported "${design.metadata.title}" as JSON.`);
      } catch {
        showFeedback('error', 'Failed to export circuit design file.');
      }
    },
    [showFeedback]
  );

  const handleImportDesignFile = useCallback(
    async (file: File) => {
      if (file.size > MAX_DESIGN_IMPORT_BYTES) {
        setDiagnosticsDialog({
          title: 'Import Rejected',
          summary: `"${file.name}" exceeds the ${Math.round(MAX_DESIGN_IMPORT_BYTES / 1024)} KB safety limit.`,
          issues: [
            {
              severity: 'error',
              code: 'file-too-large',
              message: `File size is ${(file.size / 1024).toFixed(1)} KB; maximum allowed is ${Math.round(MAX_DESIGN_IMPORT_BYTES / 1024)} KB.`,
            },
          ],
        });
        return;
      }

      let text = '';
      try {
        text = await file.text();
      } catch {
        showFeedback('error', 'Could not read the selected file.');
        return;
      }

      const result = validateCircuitDesignImport(text, file.size);
      if (!result.valid || !result.sanitizedDesign) {
        setDiagnosticsDialog({
          title: 'Invalid Circuit Design File',
          summary: `"${file.name}" could not be imported. No existing designs or workbench circuits were modified.`,
          issues: result.issues,
        });
        return;
      }

      const safeTitle = ensureUniqueImportedTitle(
        result.sanitizedDesign.metadata.title,
        designsStore.designs
      );
      const imported: VirtualLabCircuitDesign = {
        ...result.sanitizedDesign,
        metadata: {
          ...result.sanitizedDesign.metadata,
          title: safeTitle,
        },
      };

      const persisted = persistDesignsUpdate([imported, ...designsStore.designs]);
      if (!persisted.ok) {
        showFeedback('error', persisted.error ?? 'Imported file validated, but could not be stored locally.');
        return;
      }

      if (result.issues.length > 0) {
        setDiagnosticsDialog({
          title: 'Design Imported With Warnings',
          summary: `Imported "${imported.metadata.title}" into your library as a new design.`,
          issues: result.issues,
        });
      } else {
        showFeedback('success', `Imported "${imported.metadata.title}" into Saved Designs.`);
      }
    },
    [designsStore.designs, persistDesignsUpdate, showFeedback]
  );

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
      setOnboardingState((prev) =>
        prev.configuredComponent ? prev : { ...prev, configuredComponent: true }
      );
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

  const handleSelectOutputTab = useCallback(
    (tab: VirtualLabOutputTab) => {
      dispatch({ type: 'SET_OUTPUT_TAB', tab });
      if (realtime.displayResult?.status === 'ok') {
        setOnboardingState((prev) =>
          prev.inspectedOutput ? prev : { ...prev, inspectedOutput: true }
        );
      }
    },
    [realtime.displayResult]
  );

  const handleSelectProbeNode = useCallback(
    (nodeId: string) => {
      dispatch({ type: 'SET_PROBE_NODE', nodeId });
      if (realtime.displayResult?.status === 'ok') {
        setOnboardingState((prev) =>
          prev.inspectedOutput ? prev : { ...prev, inspectedOutput: true }
        );
      }
    },
    [realtime.displayResult]
  );

  const handleInspectOutput = useCallback(
    (tab: VirtualLabOutputTab, probeNodeId?: string) => {
      if (probeNodeId) dispatch({ type: 'SET_PROBE_NODE', nodeId: probeNodeId });
      dispatch({ type: 'SET_OUTPUT_TAB', tab });
      setUserManuallyOpenedOutput(true);
      if (tab === 'rf-analysis') setIsRfToolsOpen(true);
      setIsOutputExpanded(true);
      setOnboardingState((prev) =>
        prev.inspectedOutput ? prev : { ...prev, inspectedOutput: true }
      );
    },
    []
  );

  const handleToggleRfTools = useCallback(() => {
    const libraryOverlayOpen = showExperimentLibrary || showDesignsLibrary;
    if (libraryOverlayOpen) {
      setShowExperimentLibrary(false);
      setShowDesignsLibrary(false);
    }
    if (
      !libraryOverlayOpen &&
      outputVisibility.visible &&
      outputVisibility.expanded &&
      isRfToolsOpen &&
      state.activeOutputTab === 'rf-analysis'
    ) {
      setIsRfToolsOpen(false);
      if (!hasEverSucceeded && !wasExplicitlyReset) {
        setUserManuallyOpenedOutput(false);
      } else {
        setIsOutputExpanded((prev) => !prev);
      }
      return;
    }
    setIsRfToolsOpen(true);
    setUserManuallyOpenedOutput(true);
    dispatch({ type: 'SET_OUTPUT_TAB', tab: 'rf-analysis' });
    setIsOutputExpanded(true);
  }, [
    hasEverSucceeded,
    isRfToolsOpen,
    outputVisibility.expanded,
    outputVisibility.visible,
    showDesignsLibrary,
    showExperimentLibrary,
    state.activeOutputTab,
    wasExplicitlyReset,
  ]);

  const onboardingSteps = useMemo(
    () =>
      deriveOnboardingSteps({
        components: state.components,
        connections: state.connections,
        simulationResult: realtime.displayResult,
        onboarding: onboardingState,
        selectedComponentId: state.selectedComponentId,
      }),
    [
      onboardingState,
      realtime.displayResult,
      state.components,
      state.connections,
      state.selectedComponentId,
    ]
  );

  const handleRun = useCallback(() => {
    setWasExplicitlyReset(false);
    setIsRfToolsOpen(false);
    if (!hasEverSucceeded) {
      setIsOutputExpanded(true);
    }
    realtime.runAndStartLive();
  }, [hasEverSucceeded, realtime]);

  const handleTogglePlayPause = useCallback(() => {
    if (realtime.snapshot.status !== 'running') {
      setWasExplicitlyReset(false);
      setIsRfToolsOpen(false);
    }
    realtime.togglePlay();
  }, [realtime]);

  const handleResetSimulation = useCallback(() => {
    realtime.resetSimulation();
    setWasExplicitlyReset(true);
    setIsRfToolsOpen(false);
    setUserManuallyOpenedOutput(false);
  }, [realtime]);

  const handleHideOutputPanel = useCallback(() => {
    setWasExplicitlyReset(false);
    setUserManuallyOpenedOutput(false);
    setIsRfToolsOpen(false);
  }, []);

  const handleResetWorkspace = useCallback(() => {
    realtime.resetSimulation();
    setWasExplicitlyReset(true);
    setIsRfToolsOpen(false);
    setUserManuallyOpenedOutput(false);
    dispatch({ type: 'RESET_WORKSPACE' });
  }, [realtime]);

  const handleClearWorkspace = useCallback(() => {
    realtime.resetSimulation();
    setHasEverSucceeded(false);
    setWasExplicitlyReset(false);
    setUserManuallyOpenedOutput(false);
    setIsRfToolsOpen(false);
    setShowChecklistOnEmpty(false);
    setActiveDesign(null);
    dispatch({ type: 'CLEAR_WORKSPACE' });
  }, [realtime]);

  const handleClearMessages = useCallback(() => {
    dispatch({ type: 'CLEAR_MESSAGES' });
  }, []);

  const undoAvailable = canUndo(history);
  const redoAvailable = canRedo(history);
  const undoLabel = getUndoLabel(history);
  const redoLabel = getRedoLabel(history);

  const handleUndo = useCallback(() => {
    if (!canUndo(history)) return;
    realtime.resetSimulation();
    dispatch({ type: 'UNDO' });
  }, [history, realtime]);

  const handleRedo = useCallback(() => {
    if (!canRedo(history)) return;
    realtime.resetSimulation();
    dispatch({ type: 'REDO' });
  }, [history, realtime]);

  const isOverlayOpen =
    showDesignsLibrary ||
    showExperimentLibrary ||
    saveModalState !== null ||
    pendingDeleteDesign !== null ||
    pendingReplaceAction !== null ||
    diagnosticsDialog !== null;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (isOverlayOpen) return;
      if (event.key === 'Escape' && isFocusMode && !state.pendingConnection && !helpComponentType) {
        event.preventDefault();
        handleExitFocusMode();
        return;
      }
      const direction = resolveHistoryShortcut(event);
      if (!direction) return;
      if (direction === 'undo') {
        if (!canUndo(history)) return;
        event.preventDefault();
        realtime.resetSimulation();
        dispatch({ type: 'UNDO' });
      } else {
        if (!canRedo(history)) return;
        event.preventDefault();
        realtime.resetSimulation();
        dispatch({ type: 'REDO' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleExitFocusMode,
    helpComponentType,
    history,
    isFocusMode,
    isOverlayOpen,
    realtime,
    state.pendingConnection,
  ]);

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
      data-virtual-lab-focus={isFocusMode ? 'true' : 'false'}
      className={
        compactMobile
          ? `flex w-full flex-1 min-h-0 flex-col overflow-hidden bg-[var(--ml-bg-surface)] ${
              isFocusMode ? 'rounded-none' : 'border-y border-[var(--ml-border)]'
            }`
          : `flex w-full flex-1 min-h-0 flex-col ${
              isFocusMode ? 'p-0' : 'px-0 sm:px-2 lg:px-3 pt-0 pb-1.5'
            }`
      }
    >
      <div
        className={
          compactMobile
            ? 'flex flex-1 min-h-0 flex-col overflow-hidden'
            : `flex flex-1 min-h-0 flex-col overflow-hidden bg-[var(--ml-bg-surface)] ${
                isFocusMode
                  ? 'border-0 rounded-none'
                  : 'sm:rounded-xl border-y sm:border border-[var(--ml-border)] shadow-sm'
              }`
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
          isFocusMode={isFocusMode}
          activeExperimentLabel={activeExperiment?.shortTitle ?? null}
          showExperimentGuide={showExperimentGuide}
          isLibraryOpen={showExperimentLibrary}
          isDesignsOpen={showDesignsLibrary}
          activeDesignTitle={activeDesign?.id ? activeDesign.title : null}
          hasUnsavedChanges={hasUnsavedChanges}
          onOpenExperiments={handleToggleExperimentsLibrary}
          onOpenDesigns={handleToggleDesignsLibrary}
          onSaveDesign={handleOpenSaveDesignModal}
          onSaveDesignAs={handleOpenSaveAsModal}
          onToggleExperimentGuide={handleToggleExperimentGuide}
          onToggleLibrary={() => setShowDesktopLibrary((prev) => !prev)}
          onToggleProperties={() => setShowDesktopProperties((prev) => !prev)}
          onToggleFocusMode={handleToggleFocusMode}
          onRun={handleRun}
          onTogglePlayPause={handleTogglePlayPause}
          onResetSimulation={handleResetSimulation}
          onChangeSpeed={realtime.setSpeed}
          onReset={handleResetWorkspace}
          onClear={handleClearWorkspace}
          canUndo={undoAvailable}
          canRedo={redoAvailable}
          undoLabel={undoLabel}
          redoLabel={redoLabel}
          onUndo={handleUndo}
          onRedo={handleRedo}
          learningMode={learningMode}
          onChangeLearningMode={setLearningMode}
          isRfToolsOpen={isRfDrawerExpanded}
          onToggleRfTools={handleToggleRfTools}
          isChecklistDismissed={onboardingState.dismissed || (state.components.length === 0 && !showChecklistOnEmpty)}
          onReopenChecklist={() => {
            setShowChecklistOnEmpty(true);
            setOnboardingState((prev) => ({ ...prev, dismissed: false, collapsed: false }));
          }}
        />

        {!showDesignsLibrary &&
          !showExperimentLibrary &&
          !showExperimentGuide &&
          !onboardingState.dismissed &&
          (state.components.length > 0 || showChecklistOnEmpty) && (
            <OnboardingChecklist
              steps={onboardingSteps}
              collapsed={onboardingState.collapsed}
              onToggleCollapse={() =>
                setOnboardingState((prev) => ({ ...prev, collapsed: !prev.collapsed }))
              }
              onDismiss={() => {
                setShowChecklistOnEmpty(false);
                setOnboardingState((prev) => ({ ...prev, dismissed: true }));
              }}
              onOpenExperiments={handleToggleExperimentsLibrary}
            />
          )}

        {designFeedback && (
          <div
            role={designFeedback.severity === 'error' ? 'alert' : 'status'}
            className={`flex items-center justify-between gap-2 border-b px-4 py-1.5 text-xs ${
              designFeedback.severity === 'error'
                ? 'border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {designFeedback.severity === 'error' ? (
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate font-medium">{designFeedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setDesignFeedback(null)}
              aria-label="Dismiss notification"
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {showDesignsLibrary ? (
          <CircuitDesignsLibraryView
            designs={designsStore.designs}
            activeDesignId={activeDesign?.id ?? null}
            storageWarning={designsStorageWarning}
            onBackToWorkbench={() => setShowDesignsLibrary(false)}
            onOpenDesign={handleRequestOpenDesign}
            onDuplicateDesign={handleDuplicateSavedDesign}
            onEditDesign={handleEditSavedDesign}
            onDeleteDesign={setPendingDeleteDesign}
            onExportDesign={handleExportSavedDesign}
            onImportFile={handleImportDesignFile}
            onOpenTemplate={handleRequestOpenTemplate}
          />
        ) : showExperimentLibrary ? (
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
                    tabIndex={active ? 0 : -1}
                    onKeyDown={(e) => handleRovingTabKeyDown(e)}
                    onClick={() => setMobilePanel(pane.id)}
                    className={`inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-1px] focus-visible:outline-[var(--ml-accent)] ${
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
                  } lg:flex lg:w-[288px] xl:w-[320px] lg:h-auto shrink-0 lg:border-r border-[var(--ml-border)]`}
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
                  showDesktopLibrary ? 'lg:flex lg:w-[228px] xl:w-[258px] lg:h-auto' : 'lg:hidden'
                } shrink-0 lg:border-r border-[var(--ml-border)]`}
              >
                <ComponentLibraryPanel
                  onAddComponent={handleAddComponent}
                  onOpenHelp={setHelpComponentType}
                  learningMode={learningMode}
                  activeDragType={activeDragType}
                  onDragTypeChange={setActiveDragType}
                  onCollapse={() => setShowDesktopLibrary(false)}
                  className="w-full !rounded-none !border-0 !shadow-none"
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
                  onOpenExperiments={handleToggleExperimentsLibrary}
                  isRfToolsOpen={isRfDrawerExpanded}
                />
              </div>

              {/* Right: Properties Panel */}
              <div
                className={`${
                  mobilePanel === 'properties' ? 'flex w-full h-[460px]' : 'hidden'
                } ${
                  showDesktopProperties ? 'lg:flex lg:w-[244px] xl:w-[272px] lg:h-auto' : 'lg:hidden'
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
                  learningMode={learningMode}
                  onOpenHelp={setHelpComponentType}
                  onCollapse={() => setShowDesktopProperties(false)}
                  className="w-full !rounded-none !border-0 !shadow-none"
                />
              </div>
            </div>

            {/* Bottom: Collapsible Output & Measurement Area (workspace-first: hidden until run, error, reset, or manual RF open) */}
            {outputVisibility.visible && (
              <OutputPanel
                activeTab={state.activeOutputTab}
                isExpanded={outputVisibility.expanded}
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
                lifecyclePhase={lifecyclePhase}
                bannerKind={outputVisibility.bannerKind}
                suppressPlots={outputVisibility.suppressPlots}
                onHidePanel={handleHideOutputPanel}
                onRunSimulation={handleRun}
                components={state.components}
                connections={state.connections}
                experimentId={activeExperiment?.id ?? null}
                experimentName={activeExperiment?.title ?? null}
                studentConclusion={activeProgressRecord?.conclusionText ?? ''}
                onSelectProbeNode={handleSelectProbeNode}
                onSelectTab={handleSelectOutputTab}
                onToggleExpand={() => {
                  if (lifecyclePhase === 'reset' && !outputVisibility.expanded) {
                    setUserManuallyOpenedOutput(true);
                    setIsOutputExpanded(true);
                    return;
                  }
                  setIsOutputExpanded((prev) => !prev);
                }}
                onClearMessages={handleClearMessages}
                learningMode={learningMode}
              />
            )}
          </>
        )}
      </div>

      {/* Non-blocking contextual component help card */}
      {helpComponentDefinition && (
        <ComponentHelpCard
          definition={helpComponentDefinition}
          learningMode={learningMode}
          onClose={() => setHelpComponentType(null)}
          onAddComponent={(type) => {
            handleAddComponent(type);
          }}
        />
      )}

      {/* Save / Update / Save As / Edit Metadata Modal */}
      {saveModalState && (
        <SaveDesignModal
          mode={saveModalState.mode}
          initialTitle={
            saveModalState.mode === 'save-as'
              ? `${activeDesign?.title ?? 'Circuit Design'} (Copy)`
              : saveModalState.targetDesign?.metadata.title ?? activeDesign?.title ?? ''
          }
          initialDescription={
            saveModalState.targetDesign?.metadata.description ?? activeDesign?.description ?? ''
          }
          initialCategory={
            saveModalState.targetDesign?.metadata.category ?? activeDesign?.category ?? 'general'
          }
          componentCount={
            saveModalState.mode === 'edit-metadata' && saveModalState.targetDesign
              ? saveModalState.targetDesign.metadata.componentCount
              : state.components.length
          }
          connectionCount={
            saveModalState.mode === 'edit-metadata' && saveModalState.targetDesign
              ? saveModalState.targetDesign.metadata.connectionCount
              : state.connections.length
          }
          existingTitle={saveModalState.targetDesign?.metadata.title ?? null}
          errorMessage={saveModalState.errorMessage}
          onSubmit={handleSubmitSaveModal}
          onCancel={() => setSaveModalState(null)}
        />
      )}

      {/* Delete Saved Design Confirmation */}
      {pendingDeleteDesign && (
        <UnsavedChangesDialog
          title="Delete saved design?"
          message={`Permanently delete "${pendingDeleteDesign.metadata.title}" from your browser library? This cannot be undone.`}
          confirmLabel="Delete Design"
          tone="danger"
          onConfirm={handleConfirmDeleteDesign}
          onCancel={() => setPendingDeleteDesign(null)}
        />
      )}

      {/* Replace Unsaved Circuit Confirmation */}
      {pendingReplaceAction && (
        <UnsavedChangesDialog
          title={pendingReplaceAction.title}
          message={pendingReplaceAction.message}
          confirmLabel={pendingReplaceAction.confirmLabel}
          onConfirm={() => {
            const action = pendingReplaceAction.run;
            setPendingReplaceAction(null);
            action();
          }}
          onCancel={() => setPendingReplaceAction(null)}
        />
      )}

      {/* Validation Diagnostics Dialog */}
      {diagnosticsDialog && (
        <ValidationDiagnosticsDialog
          title={diagnosticsDialog.title}
          summary={diagnosticsDialog.summary}
          issues={diagnosticsDialog.issues}
          onClose={() => setDiagnosticsDialog(null)}
        />
      )}
    </div>
  );
}
