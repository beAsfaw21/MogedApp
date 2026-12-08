export interface SmartHeaderConfig {
  /** Always reveal header when scrollY is at or above this value (px). */
  topAlwaysShowY: number;
  /** Minimum scrollY before downward scrolling is allowed to hide the header (px). */
  hideAfterY: number;
  /** Accumulated downward scroll distance required to hide the header (px). */
  hideThreshold: number;
  /** Accumulated upward scroll distance required to reveal the header (px). */
  showThreshold: number;
  /** Micro-noise threshold (px) that only attenuates rather than resetting opposite travel. */
  reversalNoiseTolerance: number;
}

export const DEFAULT_SMART_HEADER_CONFIG: SmartHeaderConfig = {
  topAlwaysShowY: 64,
  hideAfterY: 112,
  hideThreshold: 24,
  showThreshold: 12,
  reversalNoiseTolerance: 3,
};

export interface SmartHeaderState {
  visible: boolean;
  lastScrollY: number;
  downProgress: number;
  upProgress: number;
}

export interface SmartHeaderStepInput {
  scrollY: number;
  /** Optional max scrollable Y (scrollHeight - innerHeight) to guard against bottom overscroll bounce. */
  maxScrollY?: number;
  /** True when keyboard focus-visible, pointer hover, or an open menu/popover is active in the header. */
  isInteracting?: boolean;
}

export function createInitialSmartHeaderState(initialScrollY = 0): SmartHeaderState {
  return {
    visible: true,
    lastScrollY: Math.max(0, initialScrollY),
    downProgress: 0,
    upProgress: 0,
  };
}

export function stepSmartHeaderScroll(
  state: SmartHeaderState,
  input: SmartHeaderStepInput,
  config: SmartHeaderConfig = DEFAULT_SMART_HEADER_CONFIG
): SmartHeaderState {
  const clampedMax =
    typeof input.maxScrollY === 'number' && Number.isFinite(input.maxScrollY)
      ? Math.max(0, input.maxScrollY)
      : undefined;

  const rawY = Number.isFinite(input.scrollY) ? input.scrollY : state.lastScrollY;
  const currentY =
    clampedMax !== undefined ? Math.min(Math.max(0, rawY), clampedMax) : Math.max(0, rawY);

  const delta = currentY - state.lastScrollY;

  if (currentY <= config.topAlwaysShowY) {
    return {
      visible: true,
      lastScrollY: currentY,
      downProgress: 0,
      upProgress: 0,
    };
  }

  if (input.isInteracting) {
    return {
      visible: true,
      lastScrollY: currentY,
      downProgress: 0,
      upProgress: 0,
    };
  }

  if (delta === 0) {
    return {
      ...state,
      lastScrollY: currentY,
    };
  }

  if (delta > 0) {
    if (!state.visible) {
      const nextUpProgress =
        delta <= config.reversalNoiseTolerance
          ? Math.max(0, state.upProgress - delta)
          : 0;
      return {
        visible: false,
        lastScrollY: currentY,
        downProgress: 0,
        upProgress: nextUpProgress,
      };
    }

    const nextDownProgress = state.downProgress + delta;
    if (currentY >= config.hideAfterY && nextDownProgress >= config.hideThreshold) {
      return {
        visible: false,
        lastScrollY: currentY,
        downProgress: 0,
        upProgress: 0,
      };
    }

    return {
      visible: true,
      lastScrollY: currentY,
      downProgress: nextDownProgress,
      upProgress: 0,
    };
  }

  const upDelta = -delta;

  if (state.visible) {
    const nextDownProgress =
      upDelta <= config.reversalNoiseTolerance
        ? Math.max(0, state.downProgress - upDelta)
        : 0;
    return {
      visible: true,
      lastScrollY: currentY,
      downProgress: nextDownProgress,
      upProgress: 0,
    };
  }

  const nextUpProgress = state.upProgress + upDelta;
  if (nextUpProgress >= config.showThreshold) {
    return {
      visible: true,
      lastScrollY: currentY,
      downProgress: 0,
      upProgress: 0,
    };
  }

  return {
    visible: false,
    lastScrollY: currentY,
    downProgress: 0,
    upProgress: nextUpProgress,
  };
}
