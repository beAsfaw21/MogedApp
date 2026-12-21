import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_OSCILLOSCOPE_CONTROLS,
  RealtimeExecutionController,
  buildLiveSpectrumFrame,
  classifyParameterChange,
  extractOscilloscopeFrame,
} from './realtimeController';
import { computeTopologySignature, runCircuitSimulation } from './numericalEngine';
import type { VirtualComponentInstance, VirtualConnection } from '../../types/virtualLab';
import type {
  LiveSpectrumFrame,
  OscilloscopeControlState,
  OscilloscopeWindowFrame,
  RealtimeControllerSnapshot,
  RealtimeSpeed,
  SpectrumControlState,
  SpectrumRefreshIntervalMs,
  TriggerEdge,
  TriggerSweepMode,
} from '../../types/virtualLabRealtime';
import type {
  SignalWindowFunction,
  SpectrumDisplayScale,
  VirtualLabSimulationResult,
} from '../../types/virtualLabSimulation';

const LIVE_RECALC_DEBOUNCE_MS = 110;

interface UseRealtimeVirtualLabParams {
  components: readonly VirtualComponentInstance[];
  connections: readonly VirtualConnection[];
  simulationResult: VirtualLabSimulationResult | null;
  selectedProbeNodeId: string | null;
  onCommitResult: (result: VirtualLabSimulationResult) => void;
  onResetRuntime: () => void;
}

export function useRealtimeVirtualLab({
  components,
  connections,
  simulationResult,
  selectedProbeNodeId,
  onCommitResult,
  onResetRuntime,
}: UseRealtimeVirtualLabParams) {
  const controllerRef = useRef<RealtimeExecutionController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = new RealtimeExecutionController({
      tickIntervalMs: 50,
      defaultSpectrumRefreshMs: 250,
      playbackTimeScale: 0.08,
    });
  }

  const [snapshot, setSnapshot] = useState<RealtimeControllerSnapshot>(() =>
    controllerRef.current!.getSnapshot()
  );

  const [oscControls, setOscControls] = useState<OscilloscopeControlState>(
    DEFAULT_OSCILLOSCOPE_CONTROLS
  );
  const [specControls, setSpecControls] = useState<SpectrumControlState>({
    spanHz: null,
    scale: 'db',
    windowFunction: 'hann',
    refreshIntervalMs: 250,
  });

  // Tracks whether the user has initiated simulation in this session so live edits auto-recalculate
  const hasSessionStartedRef = useRef(false);
  const lastValidResultRef = useRef<VirtualLabSimulationResult | null>(null);
  const lastScopeFrameRef = useRef<OscilloscopeWindowFrame | null>(null);
  const [liveSpectrumFrame, setLiveSpectrumFrame] = useState<LiveSpectrumFrame | null>(null);
  const recalcTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const oscControlsRef = useRef(oscControls);
  oscControlsRef.current = oscControls;

  // Keep latest callbacks/state in refs for debounced recalculation
  const componentsRef = useRef(components);
  const connectionsRef = useRef(connections);
  const onCommitResultRef = useRef(onCommitResult);
  componentsRef.current = components;
  connectionsRef.current = connections;
  onCommitResultRef.current = onCommitResult;

  // Subscribe to controller snapshot updates and clean up on unmount
  useEffect(() => {
    const controller = controllerRef.current!;
    const unsubscribe = controller.subscribe((next) => {
      setSnapshot(next);
    });
    return () => {
      if (recalcTimerRef.current !== null) {
        clearTimeout(recalcTimerRef.current);
        recalcTimerRef.current = null;
      }
      unsubscribe();
      controller.dispose();
    };
  }, []);

  // Re-initialize a fresh controller if React StrictMode remounted
  const getController = useCallback(() => controllerRef.current!, []);

  const currentTopologySignature = useMemo(
    () => computeTopologySignature(components, connections),
    [components, connections]
  );

  // Signature excluding parameters on instrument-only components (oscilloscope / spectrum-analyzer)
  // so turning local display knobs does not re-run the numerical solver.
  const currentSolverSignature = useMemo(() => {
    const normalized = components.map((c) =>
      classifyParameterChange(c.definitionType) === 'instrument-only'
        ? { ...c, params: {} }
        : c
    );
    return computeTopologySignature(normalized, connections);
  }, [components, connections]);

  const lastCommittedSolverSignatureRef = useRef<string | null>(null);

  // Commit valid batch/initial simulation results to controller
  useEffect(() => {
    if (!simulationResult) return;
    if (simulationResult.status === 'ok') {
      hasSessionStartedRef.current = true;
      lastValidResultRef.current = simulationResult;
      lastCommittedSolverSignatureRef.current = currentSolverSignature;
    } else {
      lastValidResultRef.current = null;
      lastCommittedSolverSignatureRef.current = currentSolverSignature;
    }
    const controller = getController();
    if (
      controller.getSnapshot().committedTopologySignature !== simulationResult.topologySignature ||
      controller.getSnapshot().isUpdating
    ) {
      controller.commitSimulationResult(simulationResult);
    }
  }, [currentSolverSignature, getController, simulationResult]);

  // Detect live topology/parameter edits and trigger honest debounced recalculation
  useEffect(() => {
    const controller = getController();
    const snap = controller.getSnapshot();

    // If workbench is empty, clear live runtime cleanly
    if (components.length === 0) {
      if (recalcTimerRef.current !== null) {
        clearTimeout(recalcTimerRef.current);
        recalcTimerRef.current = null;
      }
      hasSessionStartedRef.current = false;
      lastValidResultRef.current = null;
      lastScopeFrameRef.current = null;
      lastCommittedSolverSignatureRef.current = null;
      setLiveSpectrumFrame(null);
      if (snap.status !== 'idle' || snap.sampleCount > 0) {
        controller.reset();
      }
      return;
    }

    // Do not auto-run before user has started a simulation session
    if (!hasSessionStartedRef.current) return;

    // Already synchronized with current circuit state (including instrument-only changes)
    if (
      snap.committedTopologySignature === currentTopologySignature ||
      lastCommittedSolverSignatureRef.current === currentSolverSignature
    ) {
      return;
    }

    controller.markUpdating('Recalculating circuit with updated parameters…');

    if (recalcTimerRef.current !== null) {
      clearTimeout(recalcTimerRef.current);
    }
    recalcTimerRef.current = setTimeout(() => {
      recalcTimerRef.current = null;
      const result = runCircuitSimulation(componentsRef.current, connectionsRef.current);
      if (result.status === 'ok') {
        lastValidResultRef.current = result;
      } else {
        lastValidResultRef.current = null;
      }
      lastCommittedSolverSignatureRef.current = currentSolverSignature;
      onCommitResultRef.current(result);
      controller.commitSimulationResult(result);
    }, LIVE_RECALC_DEBOUNCE_MS);
  }, [
    components,
    connections,
    currentSolverSignature,
    currentTopologySignature,
    getController,
  ]);

  // Active result for rendering: current result if valid, otherwise dimmed last valid ONLY while updating
  const displayResult: VirtualLabSimulationResult | null = useMemo(() => {
    if (simulationResult && simulationResult.status === 'ok') return simulationResult;
    if (snapshot.isUpdating && lastValidResultRef.current) {
      return lastValidResultRef.current;
    }
    return simulationResult;
  }, [simulationResult, snapshot.isUpdating]);

  const activeNode = useMemo(() => {
    if (!displayResult || displayResult.status !== 'ok' || displayResult.nodeOrder.length === 0) {
      return null;
    }
    if (selectedProbeNodeId && displayResult.nodeOutputs[selectedProbeNodeId]) {
      return displayResult.nodeOutputs[selectedProbeNodeId];
    }
    const fallbackId = displayResult.nodeOrder[displayResult.nodeOrder.length - 1];
    return fallbackId ? displayResult.nodeOutputs[fallbackId] : null;
  }, [displayResult, selectedProbeNodeId]);

  // Keep oscilloscope frame synchronized with cursor & trigger controls (bounded buffer)
  const scopeExtraction = useMemo(() => {
    if (!activeNode || !activeNode.primarySignal) return null;
    const primary = activeNode.scopeCapture?.ch1 ?? activeNode.primarySignal;
    const secondary = activeNode.scopeCapture?.ch2 ?? activeNode.primaryInputSignal ?? null;

    return extractOscilloscopeFrame({
      primary,
      secondary,
      controls: oscControls,
      bufferCursorSample: snapshot.bufferCursorSample,
      simTimeSec: snapshot.simTimeSec,
      previousFrame: lastScopeFrameRef.current,
    });
  }, [activeNode, oscControls, snapshot.bufferCursorSample, snapshot.simTimeSec]);

  useEffect(() => {
    if (!scopeExtraction) return;
    lastScopeFrameRef.current = scopeExtraction.frame;
    if (scopeExtraction.capturedNow && oscControlsRef.current.sweepMode === 'single') {
      setOscControls((prev) => ({
        ...prev,
        singleArmed: false,
        singleCaptured: true,
      }));
    }
  }, [scopeExtraction]);

  // Throttled live FFT refresh (never runs every animation frame)
  const prevSpecKeyRef = useRef<string>('');
  useEffect(() => {
    const controller = getController();
    controller.setSpectrumRefreshInterval(specControls.refreshIntervalMs);

    if (!activeNode || !activeNode.primarySignal || !displayResult || displayResult.status !== 'ok') {
      setLiveSpectrumFrame(null);
      return;
    }

    const specKey = `${displayResult.topologySignature}|${activeNode.componentId}|${specControls.windowFunction}`;
    const force = specKey !== prevSpecKeyRef.current;

    if (!controller.shouldRefreshSpectrum(force)) {
      return;
    }

    prevSpecKeyRef.current = specKey;
    const signal = activeNode.scopeCapture?.ch1 ?? activeNode.primarySignal;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const frame = buildLiveSpectrumFrame(
      signal,
      activeNode.componentId,
      specControls.windowFunction,
      nowMs,
      snapshot.simTimeSec
    );
    setLiveSpectrumFrame(frame);
    controller.recordSpectrumRefreshed();
  }, [
    activeNode,
    displayResult,
    getController,
    snapshot.oscFrameCount,
    snapshot.simTimeSec,
    specControls.refreshIntervalMs,
    specControls.windowFunction,
  ]);

  // ── Public Execution Controls ──────────────────────────────────────

  const runAndStartLive = useCallback(() => {
    if (recalcTimerRef.current !== null) {
      clearTimeout(recalcTimerRef.current);
      recalcTimerRef.current = null;
    }
    hasSessionStartedRef.current = true;
    const result = runCircuitSimulation(componentsRef.current, connectionsRef.current);
    if (result.status === 'ok') {
      lastValidResultRef.current = result;
    } else {
      lastValidResultRef.current = null;
    }
    onCommitResultRef.current(result);
    const controller = getController();
    controller.commitSimulationResult(result);
    if (result.status === 'ok') {
      controller.play();
    }
    return result;
  }, [getController]);

  const play = useCallback(() => {
    const controller = getController();
    const snap = controller.getSnapshot();
    if (!hasSessionStartedRef.current || snap.sampleCount === 0 || snap.isStale) {
      runAndStartLive();
      return;
    }
    controller.play();
  }, [getController, runAndStartLive]);

  const pause = useCallback(() => {
    getController().pause();
  }, [getController]);

  const togglePlay = useCallback(() => {
    const snap = getController().getSnapshot();
    if (snap.status === 'running') {
      pause();
    } else {
      play();
    }
  }, [getController, pause, play]);

  const resetSimulation = useCallback(() => {
    if (recalcTimerRef.current !== null) {
      clearTimeout(recalcTimerRef.current);
      recalcTimerRef.current = null;
    }
    hasSessionStartedRef.current = false;
    lastValidResultRef.current = null;
    lastScopeFrameRef.current = null;
    setLiveSpectrumFrame(null);
    setOscControls((prev) => ({
      ...prev,
      singleArmed: false,
      singleCaptured: false,
    }));
    getController().reset();
    onResetRuntime();
  }, [getController, onResetRuntime]);

  const setSpeed = useCallback(
    (speed: RealtimeSpeed) => {
      getController().setSpeed(speed);
    },
    [getController]
  );

  // ── Instrument Control Setters ─────────────────────────────────────

  const updateOscControls = useCallback(
    (patch: Partial<OscilloscopeControlState>) => {
      setOscControls((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const setSweepMode = useCallback((mode: TriggerSweepMode) => {
    setOscControls((prev) => ({
      ...prev,
      sweepMode: mode,
      singleArmed: mode === 'single',
      singleCaptured: false,
    }));
  }, []);

  const armSingleTrigger = useCallback(() => {
    setOscControls((prev) => ({
      ...prev,
      sweepMode: 'single',
      singleArmed: true,
      singleCaptured: false,
    }));
  }, []);

  const setTriggerEdge = useCallback((edge: TriggerEdge) => {
    setOscControls((prev) => ({ ...prev, triggerEdge: edge }));
  }, []);

  const updateSpecControls = useCallback(
    (patch: Partial<SpectrumControlState>) => {
      setSpecControls((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const setSpectrumWindow = useCallback((windowFunction: SignalWindowFunction) => {
    setSpecControls((prev) => ({ ...prev, windowFunction }));
  }, []);

  const setSpectrumScale = useCallback((scale: SpectrumDisplayScale) => {
    setSpecControls((prev) => ({ ...prev, scale }));
  }, []);

  const setSpectrumRefreshMs = useCallback((refreshIntervalMs: SpectrumRefreshIntervalMs) => {
    setSpecControls((prev) => ({ ...prev, refreshIntervalMs }));
  }, []);

  return {
    snapshot,
    displayResult,
    activeNode,
    scopeFrame: scopeExtraction?.frame ?? null,
    liveSpectrumFrame,
    oscControls,
    specControls,
    play,
    pause,
    togglePlay,
    runAndStartLive,
    resetSimulation,
    setSpeed,
    updateOscControls,
    setSweepMode,
    armSingleTrigger,
    setTriggerEdge,
    updateSpecControls,
    setSpectrumWindow,
    setSpectrumScale,
    setSpectrumRefreshMs,
  };
}
