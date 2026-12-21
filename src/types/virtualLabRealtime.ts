import type {
  NumericalSignal,
  SignalSpectrum,
  SignalWindowFunction,
  SpectrumDisplayScale,
  VirtualLabSimulationResult,
} from './virtualLabSimulation';

/**
 * Execution state of the real-time simulation playback controller.
 * Strictly decoupled from the block-based numerical solver so playback
 * speed never alters the solver's physical sampling rate (fs).
 */
export type RealtimeExecutionStatus =
  | 'idle'
  | 'running'
  | 'paused'
  | 'error';

export const REALTIME_SPEEDS = [0.5, 1, 2] as const;

export type RealtimeSpeed = (typeof REALTIME_SPEEDS)[number];

export type TriggerEdge = 'rising' | 'falling';

export type TriggerSweepMode = 'auto' | 'normal' | 'single';

export type TriggerStatus = 'triggered' | 'waiting' | 'free-run' | 'captured';

export interface OscilloscopeControlState {
  timebaseMsPerDiv: number;
  /** Fixed vertical scale (volts per half-division * 4 total divisions = ±4*V/div). Ignored when autoScaleY is true. */
  verticalVPerDiv: number;
  autoScaleY: boolean;
  triggerLevelV: number;
  triggerEdge: TriggerEdge;
  sweepMode: TriggerSweepMode;
  /** True when Single mode is armed and waiting for the next valid edge. */
  singleArmed: boolean;
  /** True when Single mode has captured and frozen a frame. */
  singleCaptured: boolean;
}

export const SPECTRUM_REFRESH_INTERVALS_MS = [100, 250, 500, 1000] as const;

export type SpectrumRefreshIntervalMs = (typeof SPECTRUM_REFRESH_INTERVALS_MS)[number];

export interface SpectrumControlState {
  spanHz: number | null;
  scale: SpectrumDisplayScale;
  windowFunction: SignalWindowFunction;
  refreshIntervalMs: SpectrumRefreshIntervalMs;
}

export interface OscilloscopeWindowFrame {
  primarySamples: Float64Array;
  secondarySamples: Float64Array | null;
  sampleRateHz: number;
  windowSampleCount: number;
  /** Start index inside the bounded simulation buffer (circular index). */
  bufferStartIndex: number;
  /** Time offset in milliseconds represented by index 0 of this frame. */
  windowStartMs: number;
  /** Fixed duration displayed across 10 horizontal graticule divisions. */
  windowDurationMs: number;
  triggerStatus: TriggerStatus;
  /** Exact offset (in samples) from bufferStartIndex where trigger crossing occurred, or null. */
  triggerOffsetSample: number | null;
  capturedAtSimTimeSec: number;
}

export interface LiveSpectrumFrame {
  spectrum: SignalSpectrum;
  /** Median spectral bin magnitude (dBV) estimating broadband noise floor. */
  noiseFloorDb: number;
  computedAtWallMs: number;
  computedAtSimTimeSec: number;
  windowFunction: SignalWindowFunction;
  sourceNodeId: string;
}

export interface RealtimeControllerSnapshot {
  status: RealtimeExecutionStatus;
  /** True while a debounced numerical recalculation is pending or running. */
  isUpdating: boolean;
  /** True when the displayed result no longer matches current circuit parameters. */
  isStale: boolean;
  speed: RealtimeSpeed;
  /** Accumulated playback simulation time (seconds), strictly separate from fs. */
  simTimeSec: number;
  /** Current bounded read cursor index within [0, sampleCount). */
  bufferCursorSample: number;
  /** Total duration of the current bounded numerical buffer (N / fs). */
  bufferDurationSec: number;
  sampleRateHz: number;
  sampleCount: number;
  /** Monotonically increasing count of oscilloscope visual frames emitted. */
  oscFrameCount: number;
  /** Monotonically increasing count of FFT refreshes emitted. */
  fftFrameCount: number;
  /** Wall-clock timestamp of the most recent spectrum computation. */
  lastSpectrumRefreshMs: number;
  /** Human-readable reason for the latest status or recalculation event. */
  statusMessage: string | null;
  /** Active error message when simulation fails or parameters are invalid. */
  errorMessage: string | null;
  /** Last topology signature committed by the numerical engine. */
  committedTopologySignature: string | null;
}

export interface RealtimeControllerOptions {
  /** Oscilloscope frame tick interval in ms (default: 50 ms / 20 Hz). */
  tickIntervalMs?: number;
  /** Default FFT refresh interval in ms (default: 250 ms / 4 Hz). */
  defaultSpectrumRefreshMs?: SpectrumRefreshIntervalMs;
  /**
   * Maps 1 wall-clock second at 1× playback speed to simulated buffer time (s).
   * Default 0.08 s/s so 20 ms scope windows glide smoothly without stroboscopic aliasing.
   * Does NOT affect the numerical solver sample rate (fs).
   */
  playbackTimeScale?: number;
  /** Injectable monotonic clock for deterministic tests. */
  now?: () => number;
  /** Optional custom scheduler hooks for deterministic tests. */
  scheduleInterval?: (fn: () => void, ms: number) => unknown;
  clearIntervalFn?: (id: unknown) => void;
}

export interface ExtractedScopeSignals {
  primary: NumericalSignal;
  secondary: NumericalSignal | null;
  frame: OscilloscopeWindowFrame;
}

export type ParameterChangeClassification =
  | 'instrument-only'
  | 'circuit-recalc'
  | 'topology';

export interface ActiveSimulationBinding {
  result: VirtualLabSimulationResult;
  nodeId: string;
}
