/**
 * Shared motion-preference and scroll helpers.
 * Respects `prefers-reduced-motion: reduce` across all programmatic scroll calls.
 */

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function scrollToTopRespectingMotion(): void {
  if (typeof window === 'undefined') return;
  window.scrollTo({
    top: 0,
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
  });
}

export function scrollIntoViewRespectingMotion(
  el: HTMLElement | null | undefined,
  block: ScrollLogicalPosition = 'center'
): void {
  if (!el) return;
  el.scrollIntoView({
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    block,
  });
}
