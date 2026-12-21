import type {
  LiveSpectrumFrame,
  OscilloscopeControlState,
  OscilloscopeWindowFrame,
  ParameterChangeClassification,
  RealtimeControllerOptions,
  RealtimeControllerSnapshot,
  RealtimeSpeed,
  SpectrumRefreshIntervalMs,
  TriggerEdge,
  TriggerStatus,
} from '../../types/virtualLabRealtime';
import type {
  NumericalSignal,
  SignalSpectrum,
  SignalWindowFunction,
  VirtualLabSimulationResult,
} from '../../types/virtualLabSimulation';
import { computeSingleSidedSpectrum } from './numericalEngine';

const INSTRUMENT_TYPES = new Set(['oscilloscope', 'spectrum-analyzer']);

export const DEFAULT_OSCILLOSCOPE_CONTROLS: OscilloscopeControlState = {
  timebaseMsPerDiv: 4.0,
  verticalVPerDiv: 1.0,
  autoScaleY: true,
  triggerLevelV: 0.0,
  triggerEdge: 'rising',
  sweepMode: 'auto',
  singleArmed: false,
  singleCaptured: false,
};

/**
 * Classifies whether modifying a component's parameter affects the numerical
 * circuit solution or only local instrument display controls.
 */
export function classifyParameterChange(
  definitionType: string
): ParameterChangeClassification {
  if (INSTRUMENT_TYPES.has(definitionType)) {
    return 'instrument-only';
  }
  return 'circuit-recalc';
}

/**
 * Estimates broadband noise floor (dBV) from the median of non-DC single-sided
 * FFT magnitude bins so discrete carrier/sideband tones do not bias the floor.
 */
export function estimateNoiseFloorDb(spectrum: SignalSpectrum): number {
  const n = spectrum.magDb.length;
  if (n <= 2) return -80;
  // Copy non-DC bins with fixed stride (bounded <= 512 samples for fast median)
  const start = 1;
  const count = n - start;
  const stride = Math.max(1, Math.floor(count / 512));
  const sample: number[] = [];
  for (let i = start; i < n; i += stride) {
    const v = spectrum.magDb[i];
    if (Number.isFinite(v)) sample.push(v);
  }
  if (sample.length === 0) return -80;
  sample.sort((a, b) => a - b);
  return sample[Math.floor(sample.length / 2)];
}

/**
 * Searches a bounded circular sample buffer for a threshold crossing matching
 * `edge` and `levelV` within `[searchStart, searchStart + searchLen)`.
 * Returns the circular index of the crossing or -1 if none is found.
 */
export function findCircularTriggerCrossing(
  samples: Float64Array,
  searchStart: number,
  searchLen: number,
  levelV: number,
  edge: TriggerEdge
): number {
  const n = samples.length;
  if (n < 2) return -1;
  const steps = Math.min(n - 1, Math.max(1, searchLen));
  for (let i = 1; i <= steps; i++) {
    const prevIdx = (searchStart + i - 1) % n;
    const currIdx = (searchStart + i) % n;
    const prev = samples[prevIdx];
    const curr = samples[currIdx];
    if (edge === 'rising' && prev < levelV && curr >= levelV) {
      return currIdx;
    }
    if (edge === 'falling' && prev > levelV && curr <= levelV) {
      return currIdx;
    }
  }
  return -1;
}

export interface ExtractOscilloscopeInput {
  primary: NumericalSignal;
  secondary?: NumericalSignal | null;
  controls: OscilloscopeControlState;
  bufferCursorSample: number;
  simTimeSec: number;
  previousFrame?: OscilloscopeWindowFrame | null;
  /** Reuse pre-allocated scratch buffers when matching size to keep memory bounded. */
  scratchPrimary?: Float64Array | null;
  scratchSecondary?: Float64Array | null;
}

/**
 * Extracts a fixed-size, bounded oscilloscope frame directly from the numerical
 * engine's Float64Array output. Never fabricates samples or grows history.
 *
 * - `auto`: locks on a matching trigger crossing when available, otherwise free-runs from cursor.
 * - `normal`: locks strictly on matching trigger crossings; holds last valid frame while waiting.
 * - `single`: when armed, captures the first crossing and freezes until re-armed.
 */
export function extractOscilloscopeFrame({
  primary,
  secondary = null,
  controls,
  bufferCursorSample,
  simTimeSec,
  previousFrame = null,
}: ExtractOscilloscopeInput): {
  frame: OscilloscopeWindowFrame;
  capturedNow: boolean;
} {
  const n = primary.sampleCount;
  const fs = primary.sampleRateHz;
  const windowDurationMs = Math.max(0.5, controls.timebaseMsPerDiv * 10);
  const windowSampleCount = Math.min(
    n,
    Math.max(32, Math.round((windowDurationMs * 1e-3) * fs))
  );

  // If Single mode already captured a frame, hold it unchanged
  if (
    controls.sweepMode === 'single' &&
    controls.singleCaptured &&
    previousFrame &&
    previousFrame.windowSampleCount === windowSampleCount &&
    previousFrame.sampleRateHz === fs
  ) {
    return { frame: { ...previousFrame, triggerStatus: 'captured' }, capturedNow: false };
  }

  const cursor = ((Math.floor(bufferCursorSample) % n) + n) % n;
  const searchLen = Math.min(n, Math.max(windowSampleCount * 2, Math.floor(n * 0.5)));
  const crossingIdx = findCircularTriggerCrossing(
    primary.samples,
    cursor,
    searchLen,
    controls.triggerLevelV,
    controls.triggerEdge
  );

  let triggerStatus: TriggerStatus;
  let startIdx: number;
  let triggerOffsetSample: number | null = null;
  let capturedNow = false;

  if (controls.sweepMode === 'normal') {
    if (crossingIdx >= 0) {
      startIdx = crossingIdx;
      triggerOffsetSample = 0;
      triggerStatus = 'triggered';
    } else if (
      previousFrame &&
      previousFrame.windowSampleCount === windowSampleCount &&
      previousFrame.sampleRateHz === fs
    ) {
      return {
        frame: { ...previousFrame, triggerStatus: 'waiting' },
        capturedNow: false,
      };
    } else {
      startIdx = cursor;
      triggerStatus = 'waiting';
    }
  } else if (controls.sweepMode === 'single') {
    if (controls.singleArmed && crossingIdx >= 0) {
      startIdx = crossingIdx;
      triggerOffsetSample = 0;
      triggerStatus = 'captured';
      capturedNow = true;
    } else if (
      previousFrame &&
      previousFrame.windowSampleCount === windowSampleCount &&
      previousFrame.sampleRateHz === fs
    ) {
      return {
        frame: {
          ...previousFrame,
          triggerStatus: controls.singleArmed ? 'waiting' : 'captured',
        },
        capturedNow: false,
      };
    } else {
      startIdx = cursor;
      triggerStatus = controls.singleArmed ? 'waiting' : 'free-run';
    }
  } else {
    // Auto mode: lock if edge found, otherwise free-run from advancing cursor
    if (crossingIdx >= 0) {
      startIdx = crossingIdx;
      triggerOffsetSample = 0;
      triggerStatus = 'triggered';
    } else {
      startIdx = cursor;
      triggerStatus = 'free-run';
    }
  }

  // Copy bounded circular slice into exact window-sized typed arrays
  const primarySamples = new Float64Array(windowSampleCount);
  for (let i = 0; i < windowSampleCount; i++) {
    primarySamples[i] = primary.samples[(startIdx + i) % n];
  }

  let secondarySamples: Float64Array | null = null;
  if (secondary && secondary.sampleCount > 0) {
    const secN = secondary.sampleCount;
    secondarySamples = new Float64Array(windowSampleCount);
    for (let i = 0; i < windowSampleCount; i++) {
      secondarySamples[i] = secondary.samples[(startIdx + i) % secN];
    }
  }

  return {
    capturedNow,
    frame: {
      primarySamples,
      secondarySamples,
      sampleRateHz: fs,
      windowSampleCount,
      bufferStartIndex: startIdx,
      windowStartMs: (startIdx / fs) * 1000,
      windowDurationMs: (windowSampleCount / fs) * 1000,
      triggerStatus,
      triggerOffsetSample,
      capturedAtSimTimeSec: simTimeSec,
    },
  };
}

/**
 * Computes a calibrated live spectrum frame using the existing engine FFT helper.
 */
export function buildLiveSpectrumFrame(
  signal: NumericalSignal,
  sourceNodeId: string,
  windowFunction: SignalWindowFunction,
  nowWallMs: number,
  simTimeSec: number
): LiveSpectrumFrame {
  const spectrum = computeSingleSidedSpectrum(
    signal.samples,
    signal.sampleRateHz,
    windowFunction
  );
  return {
    spectrum,
    noiseFloorDb: estimateNoiseFloorDb(spectrum),
    computedAtWallMs: nowWallMs,
    computedAtSimTimeSec: simTimeSec,
    windowFunction,
    sourceNodeId,
  };
}

// ── Real-Time Execution Controller ───────────────────────────────────

type SnapshotListener = (snapshot: RealtimeControllerSnapshot) => void;

/**
 * Decoupled real-time playback and instrument refresh controller.
 *
 * Strictly manages:
 * - Play / Pause / Resume / Reset state transitions.
 * - Playback speed (0.5×, 1×, 2×) separate from numerical solver sample rate (fs).
 * - Single guarded execution interval (duplicate-loop prevention).
 * - Bounded circular read cursor inside [0, sampleCount).
 * - Throttled FFT refresh scheduling (never runs FFT every frame).
 * - Stale/updating flags when circuit parameters change.
 */
export class RealtimeExecutionController {
  private readonly tickIntervalMs: number;
  private readonly playbackTimeScale: number;
  private readonly now: () => number;
  private readonly scheduleInterval: (fn: () => void, ms: number) => unknown;
  private readonly clearIntervalFn: (id: unknown) => void;

  private spectrumRefreshMs: SpectrumRefreshIntervalMs;
  private timerHandle: unknown = null;
  private lastTickWallMs = 0;
  private listeners = new Set<SnapshotListener>();

  private snapshot: RealtimeControllerSnapshot;

  constructor(options: RealtimeControllerOptions = {}) {
    this.tickIntervalMs = Math.max(16, Math.min(250, options.tickIntervalMs ?? 50));
    this.spectrumRefreshMs = options.defaultSpectrumRefreshMs ?? 250;
    this.playbackTimeScale = Math.max(0.001, options.playbackTimeScale ?? 0.08);
    this.now = options.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
    this.scheduleInterval =
      options.scheduleInterval ?? ((fn, ms) => globalThis.setInterval(fn, ms));
    this.clearIntervalFn =
      options.clearIntervalFn ?? ((id) => globalThis.clearInterval(id as ReturnType<typeof setInterval>));

    this.snapshot = {
      status: 'idle',
      isUpdating: false,
      isStale: false,
      speed: 1,
      simTimeSec: 0,
      bufferCursorSample: 0,
      bufferDurationSec: 0,
      sampleRateHz: 0,
      sampleCount: 0,
      oscFrameCount: 0,
      fftFrameCount: 0,
      lastSpectrumRefreshMs: 0,
      statusMessage: null,
      errorMessage: null,
      committedTopologySignature: null,
    };
  }

  public getSnapshot(): RealtimeControllerSnapshot {
    return this.snapshot;
  }

  public subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(patch: Partial<RealtimeControllerSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }

  public isLoopActive(): boolean {
    return this.timerHandle !== null;
  }

  public setSpeed(speed: RealtimeSpeed): void {
    if (this.snapshot.speed === speed) return;
    this.emit({
      speed,
      statusMessage: `Playback speed set to ${speed}× (solver fs unchanged).`,
    });
  }

  public setSpectrumRefreshInterval(ms: SpectrumRefreshIntervalMs): void {
    this.spectrumRefreshMs = ms;
  }

  public getSpectrumRefreshInterval(): SpectrumRefreshIntervalMs {
    return this.spectrumRefreshMs;
  }

  public markUpdating(reason = 'Recalculating circuit with updated parameters…'): void {
    this.emit({
      isUpdating: true,
      isStale: true,
      statusMessage: reason,
    });
  }

  public commitSimulationResult(result: VirtualLabSimulationResult): void {
    if (result.status !== 'ok') {
      const firstErr =
        result.diagnostics.find((d) => d.severity === 'error')?.message ??
        result.diagnostics[0]?.message ??
        'Simulation failed.';
      this.stopLoop();
      this.emit({
        status: 'error',
        isUpdating: false,
        isStale: false,
        errorMessage: firstErr,
        statusMessage: 'Fix circuit or parameter errors to resume live updates.',
        committedTopologySignature: result.topologySignature,
      });
      return;
    }

    const sampleCount = result.config.sampleCount;
    const sampleRateHz = result.config.sampleRateHz;
    const wrappedCursor =
      sampleCount > 0 ? this.snapshot.bufferCursorSample % sampleCount : 0;

    this.emit({
      status: this.snapshot.status === 'error' ? 'idle' : this.snapshot.status,
      isUpdating: false,
      isStale: false,
      errorMessage: null,
      statusMessage: `Updated (${sampleRateHz} Hz · N = ${sampleCount})`,
      sampleRateHz,
      sampleCount,
      bufferDurationSec: result.config.durationSec,
      bufferCursorSample: wrappedCursor,
      committedTopologySignature: result.topologySignature,
      lastSpectrumRefreshMs: 0, // force FFT refresh on next read after parameter commit
    });
  }

  public play(): void {
    if (this.snapshot.status === 'error') {
      return;
    }
    if (this.snapshot.sampleCount <= 0) {
      this.emit({
        statusMessage: 'Run or wire a valid circuit to start live playback.',
      });
      return;
    }
    // Strict duplicate-loop guard
    if (this.timerHandle !== null) {
      if (this.snapshot.status !== 'running') {
        this.emit({ status: 'running', statusMessage: 'Live playback running' });
      }
      return;
    }
    this.lastTickWallMs = this.now();
    this.emit({
      status: 'running',
      errorMessage: null,
      statusMessage: `Live playback running (${this.snapshot.speed}×)`,
    });
    this.timerHandle = this.scheduleInterval(() => this.tick(), this.tickIntervalMs);
  }

  public pause(): void {
    if (this.snapshot.status !== 'running' && this.timerHandle === null) {
      return;
    }
    this.stopLoop();
    this.emit({
      status: 'paused',
      statusMessage: 'Playback paused',
    });
  }

  public resume(): void {
    if (this.snapshot.status === 'paused' || this.snapshot.status === 'idle') {
      this.play();
    }
  }

  public reset(): void {
    this.stopLoop();
    this.emit({
      status: 'idle',
      isUpdating: false,
      isStale: false,
      simTimeSec: 0,
      bufferCursorSample: 0,
      oscFrameCount: 0,
      fftFrameCount: 0,
      lastSpectrumRefreshMs: 0,
      errorMessage: null,
      statusMessage: 'Simulation clock reset',
    });
  }

  /**
   * Advances simulation playback clock and circular cursor by elapsed wall time.
   * Exposed publicly so deterministic tests can step time directly without timers.
   */
  public stepWallDeltaMs(dtWallMs: number): boolean {
    if (this.snapshot.status !== 'running' || this.snapshot.sampleCount <= 0) {
      return false;
    }
    // Clamp large jumps (e.g., background browser tab) so cursor never explodes
    const clampedWallSec = Math.max(0, Math.min(0.25, dtWallMs / 1000));
    const dtSimSec = clampedWallSec * this.snapshot.speed * this.playbackTimeScale;
    const nextSimTimeSec = this.snapshot.simTimeSec + dtSimSec;
    const deltaSamples = dtSimSec * this.snapshot.sampleRateHz;
    const n = this.snapshot.sampleCount;
    const nextCursor = (((this.snapshot.bufferCursorSample + deltaSamples) % n) + n) % n;

    this.emit({
      simTimeSec: nextSimTimeSec,
      bufferCursorSample: nextCursor,
      oscFrameCount: this.snapshot.oscFrameCount + 1,
    });
    return true;
  }

  private tick(): void {
    const currentWall = this.now();
    const dtWallMs = currentWall - this.lastTickWallMs;
    this.lastTickWallMs = currentWall;
    this.stepWallDeltaMs(dtWallMs);
  }

  /**
   * Returns true if enough wall time elapsed since the last FFT update.
   */
  public shouldRefreshSpectrum(force = false): boolean {
    if (force) return true;
    if (this.snapshot.lastSpectrumRefreshMs === 0) return true;
    return this.now() - this.snapshot.lastSpectrumRefreshMs >= this.spectrumRefreshMs;
  }

  public recordSpectrumRefreshed(): void {
    this.emit({
      fftFrameCount: this.snapshot.fftFrameCount + 1,
      lastSpectrumRefreshMs: this.now(),
    });
  }

  private stopLoop(): void {
    if (this.timerHandle !== null) {
      this.clearIntervalFn(this.timerHandle);
      this.timerHandle = null;
    }
  }

  /**
   * Disposes all active timers and subscribers (call on unmount).
   */
  public dispose(): void {
    this.stopLoop();
    this.listeners.clear();
  }
}
