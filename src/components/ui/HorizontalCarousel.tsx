import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type WheelEvent,
} from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface HorizontalCarouselProps {
  ariaLabel: string;
  children: ReactNode;
  /**
   * 'horizontal-strip': edge-to-edge swipe strip on < md (mobile), structured carousel on md+
   * 'vertical': normal vertical stack on < md (mobile), horizontal carousel on md+
   */
  mobileLayout?: 'horizontal-strip' | 'vertical';
  className?: string;
  trackClassName?: string;
  recalcKey?: string | number;
  hintLabel?: string;
}

export function HorizontalCarousel({
  ariaLabel,
  children,
  mobileLayout = 'vertical',
  className = '',
  trackClassName = '',
  recalcKey,
  hintLabel,
}: HorizontalCarouselProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [scrollState, setScrollState] = useState({
    hasOverflow: false,
    canScrollLeft: false,
    canScrollRight: false,
    thumbLeftPct: 0,
    thumbWidthPct: 100,
  });

  const updateScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;

    const { scrollLeft, scrollWidth, clientWidth } = el;
    const maxScroll = scrollWidth - clientWidth;
    const hasOverflow = maxScroll > 6;

    if (!hasOverflow) {
      setScrollState((prev) =>
        !prev.hasOverflow && !prev.canScrollLeft && !prev.canScrollRight
          ? prev
          : {
              hasOverflow: false,
              canScrollLeft: false,
              canScrollRight: false,
              thumbLeftPct: 0,
              thumbWidthPct: 100,
            }
      );
      return;
    }

    const canScrollLeft = scrollLeft > 4;
    const canScrollRight = scrollLeft < maxScroll - 4;
    const thumbWidthPct = Math.max(16, Math.min(86, (clientWidth / scrollWidth) * 100));
    const progress = Math.max(0, Math.min(1, scrollLeft / maxScroll));
    const thumbLeftPct = progress * (100 - thumbWidthPct);

    setScrollState({
      hasOverflow: true,
      canScrollLeft,
      canScrollRight,
      thumbLeftPct,
      thumbWidthPct,
    });
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    updateScrollState();
    const rafId = window.requestAnimationFrame(updateScrollState);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        updateScrollState();
      });
      resizeObserver.observe(el);
      if (el.firstElementChild) {
        resizeObserver.observe(el.firstElementChild);
      }
    }

    window.addEventListener('resize', updateScrollState, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updateScrollState);
    };
  }, [updateScrollState, recalcKey]);

  const scrollByStep = useCallback((direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;

    const firstCard = el.firstElementChild as HTMLElement | null;
    const cardWidth = firstCard ? firstCard.getBoundingClientRect().width : 360;
    const visibleStep = Math.max(cardWidth, Math.round(el.clientWidth * 0.72));
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    el.scrollBy({
      left: direction * visibleStep,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  }, []);

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLSelectElement
    ) {
      return;
    }
    if (!scrollState.hasOverflow) return;

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      scrollByStep(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      scrollByStep(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      trackRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
    } else if (e.key === 'End' && trackRef.current) {
      e.preventDefault();
      trackRef.current.scrollTo({
        left: trackRef.current.scrollWidth,
        behavior: 'smooth',
      });
    }
  };

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    const el = trackRef.current;
    if (!el || !scrollState.hasOverflow) return;
    // Allow Shift+Wheel to scroll horizontally without ever blocking normal vertical page scroll
    if (e.shiftKey && Math.abs(e.deltaY) > 0) {
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    }
  };

  const baseTrackClasses =
    mobileLayout === 'horizontal-strip'
      ? 'flex overflow-x-auto snap-x snap-mandatory gap-3.5 pb-2 -mx-4 px-4 no-scrollbar md:mx-0 md:px-0 md:py-1.5 md:pb-3.5 md:gap-5 lg:gap-6 md:ml-hscroll'
      : 'flex flex-col gap-4 md:flex-row md:items-stretch md:overflow-x-auto md:snap-x md:snap-mandatory md:gap-5 lg:gap-6 md:py-1.5 md:pb-3.5 md:ml-hscroll';

  return (
    <div className={`relative min-w-0 ${className}`}>
      {scrollState.hasOverflow && (
        <div className="mb-3 hidden md:flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-xs text-[var(--ml-text-muted)]">
            <div
              className="relative h-1.5 w-28 overflow-hidden rounded-full bg-[var(--ml-border)]/75"
              aria-hidden="true"
            >
              <div
                className="absolute inset-y-0 rounded-full bg-[var(--ml-accent)] transition-[left,width] duration-150"
                style={{
                  left: `${scrollState.thumbLeftPct}%`,
                  width: `${scrollState.thumbWidthPct}%`,
                }}
              />
            </div>
            <span>{hintLabel ? `${hintLabel} · Scroll or use arrows` : 'Scroll or use arrows'}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => scrollByStep(-1)}
              disabled={!scrollState.canScrollLeft}
              aria-label={`Scroll ${ariaLabel} left`}
              className="ml-card inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--ml-border-strong)] text-[var(--ml-text-secondary)] transition-colors hover:border-[var(--ml-accent)] hover:text-[var(--ml-accent-text)] disabled:opacity-35 disabled:hover:border-[var(--ml-border-strong)] disabled:hover:text-[var(--ml-text-secondary)] disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)]"
            >
              <ChevronLeft className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollByStep(1)}
              disabled={!scrollState.canScrollRight}
              aria-label={`Scroll ${ariaLabel} right`}
              className="ml-card inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--ml-border-strong)] text-[var(--ml-text-secondary)] transition-colors hover:border-[var(--ml-accent)] hover:text-[var(--ml-accent-text)] disabled:opacity-35 disabled:hover:border-[var(--ml-border-strong)] disabled:hover:text-[var(--ml-text-secondary)] disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)]"
            >
              <ChevronRight className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <div
        ref={trackRef}
        role="region"
        aria-roledescription="carousel"
        aria-label={ariaLabel}
        tabIndex={scrollState.hasOverflow ? 0 : undefined}
        onScroll={updateScrollState}
        onKeyDown={handleKeyDown}
        onWheel={handleWheel}
        className={`${baseTrackClasses} focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ml-accent)] rounded-xl ${trackClassName}`}
      >
        {children}
      </div>
    </div>
  );
}
