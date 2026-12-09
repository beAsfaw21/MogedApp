export const PLAYBACK_SPEEDS = [0.25, 0.5, 1, 1.5, 2] as const;

export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

export function isValidPlaybackSpeed(value: number): value is PlaybackSpeed {
  return (PLAYBACK_SPEEDS as readonly number[]).includes(value);
}

export function formatPlaybackSpeed(speed: PlaybackSpeed): string {
  return `${speed}×`;
}

export interface AdvanceCursorInput {
  cursorFloat: number;
  dtSec: number;
  stepsPerSecond: number;
  speed: PlaybackSpeed;
  totalSteps: number;
  wrap: boolean;
}

export interface AdvanceCursorResult {
  nextCursorFloat: number;
  cursorIndex: number;
  reachedEnd: boolean;
}

/**
 * Pure, drift-free simulation cursor step calculation.
 * Keeps continuous floating-point simulation time independent of UI frame rates.
 */
export function advanceSimulationCursor({
  cursorFloat,
  dtSec,
  stepsPerSecond,
  speed,
  totalSteps,
  wrap,
}: AdvanceCursorInput): AdvanceCursorResult {
  const safeTotal = Math.max(1, Math.floor(totalSteps));
  if (safeTotal <= 1) {
    return { nextCursorFloat: 0, cursorIndex: 0, reachedEnd: !wrap };
  }

  const clampedDt = Math.max(0, Math.min(0.1, dtSec));
  const delta = clampedDt * Math.max(0, stepsPerSecond) * speed;
  let next = cursorFloat + delta;
  let reachedEnd = false;

  if (wrap) {
    next = ((next % safeTotal) + safeTotal) % safeTotal;
  } else if (next >= safeTotal - 1) {
    next = safeTotal - 1;
    reachedEnd = true;
  } else if (next < 0) {
    next = 0;
  }

  const cursorIndex = Math.min(safeTotal - 1, Math.max(0, Math.round(next)));
  return {
    nextCursorFloat: next,
    cursorIndex,
    reachedEnd,
  };
}

/**
 * Computes normalized scaled stage-transition dwell time (ms) for Media Lab
 * sequential "Run All" visualization pacing. Underlying Web Worker DSP always
 * runs at native compute speed; only the stage-to-stage visual cadence scales.
 */
export function computeScaledStageDwellMs(
  speed: PlaybackSpeed,
  baseDwellMs = 320
): number {
  const safeBase = Math.max(40, baseDwellMs);
  return Math.round(safeBase / speed);
}
