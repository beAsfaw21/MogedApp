import { useCallback, useEffect, useRef, useState } from 'react';
import {
  advanceSimulationCursor,
  type PlaybackSpeed,
} from '../simulation-engine/playbackClock';
import { prefersReducedMotion } from '../utils/motion';

export type SimulationViewMode = 'dynamic' | 'static';
export type { PlaybackSpeed };

export interface UseSimulationPlaybackOptions {
  totalSteps: number;
  stepsPerSecond?: number;
  defaultMode?: SimulationViewMode;
  wrap?: boolean;
  initialStep?: number;
  fpsCap?: number;
}

export function useSimulationPlayback({
  totalSteps,
  stepsPerSecond = 40,
  defaultMode = 'dynamic',
  wrap = true,
  initialStep = 0,
  fpsCap = 30,
}: UseSimulationPlaybackOptions) {
  const [mode, setModeState] = useState<SimulationViewMode>(defaultMode);
  const [isPlaying, setIsPlaying] = useState<boolean>(
    () => defaultMode === 'dynamic' && !prefersReducedMotion()
  );
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [cursorFloat, setCursorFloat] = useState<number>(initialStep);

  const cursorFloatRef = useRef<number>(initialStep);
  const totalStepsRef = useRef<number>(totalSteps);
  const stepsPerSecondRef = useRef<number>(stepsPerSecond);
  const speedRef = useRef<PlaybackSpeed>(speed);
  const wrapRef = useRef<boolean>(wrap);

  totalStepsRef.current = Math.max(1, totalSteps);
  stepsPerSecondRef.current = stepsPerSecond;
  speedRef.current = speed;
  wrapRef.current = wrap;

  const setCursorDirect = useCallback((nextVal: number) => {
    const total = totalStepsRef.current;
    const clamped =
      total <= 1
        ? 0
        : wrapRef.current
          ? ((nextVal % total) + total) % total
          : Math.min(total - 1, Math.max(0, nextVal));
    cursorFloatRef.current = clamped;
    setCursorFloat(clamped);
  }, []);

  // Clamp cursor cleanly whenever totalSteps shrinks
  useEffect(() => {
    if (cursorFloatRef.current >= totalSteps) {
      setCursorDirect(wrap ? cursorFloatRef.current % Math.max(1, totalSteps) : Math.max(0, totalSteps - 1));
    }
  }, [totalSteps, wrap, setCursorDirect]);

  const setMode = useCallback((nextMode: SimulationViewMode) => {
    setModeState(nextMode);
    if (nextMode === 'static') {
      setIsPlaying(false);
    } else if (!prefersReducedMotion()) {
      setIsPlaying(true);
    }
  }, []);

  const play = useCallback(() => {
    setModeState('dynamic');
    if (!wrapRef.current && cursorFloatRef.current >= totalStepsRef.current - 1) {
      cursorFloatRef.current = 0;
      setCursorFloat(0);
    }
    setIsPlaying(true);
  }, []);

  const pause = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      pause();
    } else {
      play();
    }
  }, [isPlaying, pause, play]);

  const restart = useCallback(() => {
    setModeState('dynamic');
    cursorFloatRef.current = 0;
    setCursorFloat(0);
    setIsPlaying(!prefersReducedMotion());
  }, []);

  const stepForward = useCallback(
    (stepAmount = 1) => {
      setModeState('dynamic');
      setIsPlaying(false);
      const total = totalStepsRef.current;
      const currentInt = Math.round(cursorFloatRef.current);
      const next = wrapRef.current
        ? (((currentInt + stepAmount) % total) + total) % total
        : Math.min(total - 1, currentInt + stepAmount);
      cursorFloatRef.current = next;
      setCursorFloat(next);
    },
    []
  );

  const stepBackward = useCallback(
    (stepAmount = 1) => {
      setModeState('dynamic');
      setIsPlaying(false);
      const total = totalStepsRef.current;
      const currentInt = Math.round(cursorFloatRef.current);
      const next = wrapRef.current
        ? (((currentInt - stepAmount) % total) + total) % total
        : Math.max(0, currentInt - stepAmount);
      cursorFloatRef.current = next;
      setCursorFloat(next);
    },
    []
  );

  useEffect(() => {
    if (mode !== 'dynamic' || !isPlaying || totalSteps <= 1) {
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    let lastCommitTime = lastTime;
    const minFrameMs = 1000 / Math.max(10, fpsCap);

    const tick = (now: number) => {
      const dtSec = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
      lastTime = now;

      const step = advanceSimulationCursor({
        cursorFloat: cursorFloatRef.current,
        dtSec,
        stepsPerSecond: stepsPerSecondRef.current,
        speed: speedRef.current,
        totalSteps: totalStepsRef.current,
        wrap: wrapRef.current,
      });

      cursorFloatRef.current = step.nextCursorFloat;

      if (step.reachedEnd) {
        setCursorFloat(step.nextCursorFloat);
        setIsPlaying(false);
        return;
      }

      if (now - lastCommitTime >= minFrameMs) {
        lastCommitTime = now;
        setCursorFloat(step.nextCursorFloat);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [mode, isPlaying, totalSteps, fpsCap]);

  const scrubToIndex = useCallback(
    (index: number) => {
      setModeState('dynamic');
      setIsPlaying(false);
      setCursorDirect(index);
    },
    [setCursorDirect]
  );

  const cursorIndex =
    totalSteps <= 1
      ? 0
      : Math.min(totalSteps - 1, Math.max(0, Math.round(cursorFloat)));

  const isFrozen = mode === 'dynamic' && !isPlaying;

  const returnToStatic = useCallback(() => {
    setMode('static');
  }, [setMode]);

  return {
    mode,
    setMode,
    returnToStatic,
    isPlaying,
    isFrozen,
    play,
    pause,
    togglePlay,
    restart,
    stepForward,
    stepBackward,
    speed,
    setSpeed,
    cursorFloat,
    cursorIndex,
    setCursorIndex: setCursorDirect,
    scrubToIndex,
  };
}

