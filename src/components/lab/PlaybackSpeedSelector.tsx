import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Gauge } from 'lucide-react';
import {
  formatPlaybackSpeed,
  PLAYBACK_SPEEDS,
  type PlaybackSpeed,
} from '../../simulation-engine/playbackClock';

interface PlaybackSpeedSelectorProps {
  speed: PlaybackSpeed;
  onSpeedChange: (speed: PlaybackSpeed) => void;
  ariaLabel?: string;
  compact?: boolean;
  showIcon?: boolean;
  disabled?: boolean;
}

interface MenuPosition {
  left: number;
  top?: number;
  bottom?: number;
  openUpward: boolean;
}

const MENU_WIDTH = 124;
const ESTIMATED_MENU_HEIGHT = 216;
const VIEWPORT_MARGIN = 8;

export function PlaybackSpeedSelector({
  speed,
  onSpeedChange,
  ariaLabel = 'Playback speed',
  compact = false,
  showIcon = true,
  disabled = false,
}: PlaybackSpeedSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);

  const menuId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const shouldRestoreFocusRef = useRef(false);

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Close cleanly if the trigger scrolls completely out of the viewport
    if (rect.bottom < 0 || rect.top > vh || rect.right < 0 || rect.left > vw) {
      setIsOpen(false);
      return;
    }

    const preferRightAlign = rect.left + MENU_WIDTH > vw - VIEWPORT_MARGIN;
    const rawLeft = preferRightAlign ? rect.right - MENU_WIDTH : rect.left;
    const left = Math.max(
      VIEWPORT_MARGIN,
      Math.min(vw - MENU_WIDTH - VIEWPORT_MARGIN, rawLeft)
    );

    const spaceBelow = vh - rect.bottom - VIEWPORT_MARGIN;
    const spaceAbove = rect.top - VIEWPORT_MARGIN;
    const openUpward =
      spaceBelow < ESTIMATED_MENU_HEIGHT && spaceAbove > spaceBelow;

    if (openUpward) {
      setMenuPos({
        left,
        bottom: vh - rect.top + 6,
        openUpward: true,
      });
    } else {
      setMenuPos({
        left,
        top: rect.bottom + 6,
        openUpward: false,
      });
    }
  }, []);

  const closeMenu = useCallback((restoreFocus: boolean) => {
    shouldRestoreFocusRef.current = restoreFocus;
    setIsOpen(false);
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updateMenuPosition();
  }, [isOpen, updateMenuPosition]);

  // Focus active option when dropdown opens, and restore focus to trigger when closed via keyboard/selection
  useEffect(() => {
    if (isOpen) {
      const selectedIdx = Math.max(0, PLAYBACK_SPEEDS.indexOf(speed));
      const raf = window.requestAnimationFrame(() => {
        optionRefs.current[selectedIdx]?.focus({ preventScroll: true });
      });
      return () => window.cancelAnimationFrame(raf);
    }

    if (shouldRestoreFocusRef.current) {
      shouldRestoreFocusRef.current = false;
      window.requestAnimationFrame(() => {
        triggerRef.current?.focus({ preventScroll: true });
      });
    }
  }, [isOpen, speed]);

  // Close on outside click, Escape, or resize; reposition on scroll
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      closeMenu(false);
    };

    const handleWindowKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeMenu(true);
      }
    };

    const handleScroll = (event: Event) => {
      const target = event.target as Node | null;
      if (target && menuRef.current?.contains(target)) return;
      updateMenuPosition();
    };

    const handleResize = () => {
      updateMenuPosition();
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleWindowKeyDown, true);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleResize);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleWindowKeyDown, true);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleResize);
    };
  }, [isOpen, closeMenu, updateMenuPosition]);

  const handleSelectSpeed = (nextSpeed: PlaybackSpeed) => {
    onSpeedChange(nextSpeed);
    closeMenu(true);
  };

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      }
    } else if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      closeMenu(true);
    }
  };

  const handleOptionKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    const count = PLAYBACK_SPEEDS.length;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      optionRefs.current[(index + 1) % count]?.focus({ preventScroll: true });
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      optionRefs.current[(index - 1 + count) % count]?.focus({
        preventScroll: true,
      });
    } else if (event.key === 'Home') {
      event.preventDefault();
      optionRefs.current[0]?.focus({ preventScroll: true });
    } else if (event.key === 'End') {
      event.preventDefault();
      optionRefs.current[count - 1]?.focus({ preventScroll: true });
    } else if (event.key === 'Tab') {
      triggerRef.current?.focus({ preventScroll: true });
      closeMenu(false);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu(true);
    }
  };

  const currentLabel = formatPlaybackSpeed(speed);

  return (
    <div className="relative inline-flex shrink-0">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        aria-label={`${ariaLabel}: ${currentLabel}`}
        title={`Playback speed: ${currentLabel}`}
        onClick={() => {
          if (isOpen) {
            closeMenu(false);
          } else {
            setIsOpen(true);
          }
        }}
        onKeyDown={handleTriggerKeyDown}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border font-mono font-semibold tabular-nums whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)] ${
          compact
            ? 'min-h-[38px] px-2.5 py-1.5 text-xs sm:text-[13px]'
            : 'min-h-[40px] px-3 py-1.5 text-xs sm:text-sm'
        } ${
          isOpen
            ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
            : 'border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)] hover:bg-[var(--ml-bg-subtle)] hover:border-[var(--ml-accent)]/60'
        }`}
      >
        {showIcon && (
          <Gauge
            className="h-3.5 w-3.5 shrink-0 text-[var(--ml-accent-text)]"
            aria-hidden="true"
          />
        )}
        <span>{currentLabel}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
            isOpen
              ? 'rotate-180 text-[var(--ml-accent-text)]'
              : 'text-[var(--ml-text-muted)]'
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen &&
        menuPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            id={menuId}
            role="listbox"
            aria-label={ariaLabel}
            style={{
              position: 'fixed',
              left: `${menuPos.left}px`,
              top: menuPos.top !== undefined ? `${menuPos.top}px` : undefined,
              bottom:
                menuPos.bottom !== undefined ? `${menuPos.bottom}px` : undefined,
              width: `${MENU_WIDTH}px`,
              transformOrigin: menuPos.openUpward
                ? 'bottom center'
                : 'top center',
            }}
            className="z-[90] rounded-xl border border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] p-1.5 shadow-lg dark:shadow-[0_14px_32px_rgba(0,0,0,0.58)] ml-popover-enter"
          >
            {PLAYBACK_SPEEDS.map((sp, idx) => {
              const selected = speed === sp;
              const label = formatPlaybackSpeed(sp);
              return (
                <button
                  key={sp}
                  ref={(el) => {
                    optionRefs.current[idx] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  aria-label={`Playback speed ${label}`}
                  data-active={selected}
                  onClick={() => handleSelectSpeed(sp)}
                  onKeyDown={(e) => handleOptionKeyDown(e, idx)}
                  className={`flex min-h-[38px] w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 font-mono text-xs sm:text-[13px] tabular-nums transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--ml-accent)] ${
                    selected
                      ? 'bg-[var(--ml-accent-soft)] font-bold text-[var(--ml-accent-text)]'
                      : 'font-medium text-[var(--ml-text-secondary)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)]'
                  }`}
                >
                  <span>{label}</span>
                  <Check
                    className={`h-3.5 w-3.5 shrink-0 ${
                      selected
                        ? 'opacity-100 text-[var(--ml-accent-text)]'
                        : 'opacity-0'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
