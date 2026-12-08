export const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export type RovingOrientation = 'horizontal' | 'vertical' | 'both';

function isFocusableElementVisible(el: HTMLElement): boolean {
  if (el.hasAttribute('hidden') || el.getAttribute('aria-hidden') === 'true') {
    return false;
  }
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') {
      return false;
    }
  }
  return true;
}

export function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  const nodes = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return nodes.filter(isFocusableElementVisible);
}

export function computeNextTrapIndex(
  currentIndex: number,
  total: number,
  shiftKey: boolean
): number {
  if (total <= 0) return -1;
  if (shiftKey) {
    return currentIndex <= 0 || currentIndex >= total ? total - 1 : currentIndex - 1;
  }
  return currentIndex < 0 || currentIndex >= total - 1 ? 0 : currentIndex + 1;
}

export interface KeyEventLike {
  key: string;
  shiftKey?: boolean;
  preventDefault: () => void;
  currentTarget?: EventTarget | null;
}

/**
 * Traps Tab / Shift+Tab focus within an open modal/dialog container.
 * Returns true if focus wrapping was handled and default browser tab was prevented.
 */
export function trapDialogFocusKeyDown(
  event: KeyEventLike,
  container: HTMLElement | null
): boolean {
  if (event.key !== 'Tab' || !container) return false;

  const focusables = getFocusableElements(container);
  if (focusables.length === 0) {
    event.preventDefault();
    container.focus();
    return true;
  }

  const active = (container.ownerDocument?.activeElement ?? null) as HTMLElement | null;
  const currentIndex = active ? focusables.indexOf(active) : -1;
  const shift = Boolean(event.shiftKey);

  if (currentIndex === -1) {
    event.preventDefault();
    focusables[shift ? focusables.length - 1 : 0].focus();
    return true;
  }

  if (shift && currentIndex === 0) {
    event.preventDefault();
    focusables[focusables.length - 1].focus();
    return true;
  }

  if (!shift && currentIndex === focusables.length - 1) {
    event.preventDefault();
    focusables[0].focus();
    return true;
  }

  return false;
}

export function computeRovingIndex(
  currentIndex: number,
  total: number,
  key: string,
  orientation: RovingOrientation = 'horizontal'
): number | null {
  if (total <= 0) return null;

  if (key === 'Home') return 0;
  if (key === 'End') return total - 1;

  const nextKeys =
    orientation === 'horizontal'
      ? ['ArrowRight']
      : orientation === 'vertical'
      ? ['ArrowDown']
      : ['ArrowRight', 'ArrowDown'];

  const prevKeys =
    orientation === 'horizontal'
      ? ['ArrowLeft']
      : orientation === 'vertical'
      ? ['ArrowUp']
      : ['ArrowLeft', 'ArrowUp'];

  if (nextKeys.includes(key)) {
    return currentIndex < 0 ? 0 : (currentIndex + 1) % total;
  }

  if (prevKeys.includes(key)) {
    return currentIndex < 0 ? total - 1 : (currentIndex - 1 + total) % total;
  }

  return null;
}

export interface RovingKeyOptions {
  orientation?: RovingOrientation;
  selector?: string;
  autoActivate?: boolean;
}

export function handleRovingGroupKeyDown(
  event: KeyEventLike,
  options: RovingKeyOptions = {}
): HTMLElement | null {
  const {
    orientation = 'horizontal',
    selector = '[role="tab"]:not([disabled]), [role="menuitem"]:not([disabled]), [role="menuitemradio"]:not([disabled])',
    autoActivate = false,
  } = options;

  const target = event.currentTarget as HTMLElement | null;
  if (!target) return null;

  const group =
    target.closest<HTMLElement>('[role="tablist"], [role="menu"], [data-roving-group]') ??
    target.parentElement;
  if (!group) return null;

  const items = Array.from(group.querySelectorAll<HTMLElement>(selector)).filter(
    isFocusableElementVisible
  );
  if (items.length === 0) return null;

  const currentIndex = items.indexOf(target);
  const nextIndex = computeRovingIndex(currentIndex, items.length, event.key, orientation);
  if (nextIndex === null) return null;

  event.preventDefault();
  const nextItem = items[nextIndex];
  nextItem.focus();
  if (autoActivate) {
    nextItem.click();
  }
  return nextItem;
}

export function handleRovingTabKeyDown(
  event: KeyEventLike,
  orientation: RovingOrientation = 'horizontal',
  autoActivate = true
): HTMLElement | null {
  return handleRovingGroupKeyDown(event, {
    orientation,
    selector: '[role="tab"]:not([disabled])',
    autoActivate,
  });
}

export function handleRovingMenuKeyDown(
  event: KeyEventLike,
  orientation: RovingOrientation = 'vertical'
): HTMLElement | null {
  return handleRovingGroupKeyDown(event, {
    orientation,
    selector: '[role="menuitem"]:not([disabled]), [role="menuitemradio"]:not([disabled])',
    autoActivate: false,
  });
}

export const ROUTE_TITLES: Record<string, string> = {
  home: 'Home',
  chapters: 'Curriculum Chapters',
  'chapter-detail': 'Chapter Workspace',
  laboratory: 'Interactive Laboratory',
  'media-lab': 'Real Media Lab',
  tradeoffs: 'Engineering Trade-offs',
  applications: 'System Applications',
  resources: 'Resources & Formula Sheet',
  assessments: 'Self-Check Assessments',
  architecture: 'Architecture Docs',
};

export function formatRouteAnnouncement(route: string, detail?: string): string {
  const title = ROUTE_TITLES[route] ?? route;
  return detail ? `Navigated to ${title}: ${detail}` : `Navigated to ${title}`;
}
