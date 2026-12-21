import type { VirtualLabCategory } from '../../types/virtualLab';

/**
 * Restrained category accent mapping aligned with MogedLab's palette.
 * Uses CSS variables and WCAG-safe light/dark pairs without loud neon tones.
 */
export const CATEGORY_ACCENT_STYLES: Record<
  VirtualLabCategory,
  {
    stroke: string;
    labelClass: string;
    tintBg: string;
    borderHover: string;
  }
> = {
  sources: {
    stroke: 'var(--ml-accent)',
    labelClass: 'text-[var(--ml-accent-text)]',
    tintBg: 'bg-[var(--ml-accent-soft)]',
    borderHover: 'hover:border-[var(--ml-accent)]/60',
  },
  modulation: {
    stroke: 'var(--ml-indigo)',
    labelClass: 'text-[var(--ml-indigo-text)]',
    tintBg: 'bg-[var(--ml-indigo-soft)]',
    borderHover: 'hover:border-[var(--ml-indigo)]/60',
  },
  processing: {
    stroke: '#0284c7',
    labelClass: 'text-sky-700 dark:text-sky-300',
    tintBg: 'bg-sky-500/10 dark:bg-sky-400/12',
    borderHover: 'hover:border-sky-500/55',
  },
  channels: {
    stroke: '#b45309',
    labelClass: 'text-amber-700 dark:text-amber-300',
    tintBg: 'bg-amber-500/10 dark:bg-amber-400/12',
    borderHover: 'hover:border-amber-500/55',
  },
  measurement: {
    stroke: '#047857',
    labelClass: 'text-emerald-700 dark:text-emerald-300',
    tintBg: 'bg-emerald-500/10 dark:bg-emerald-400/12',
    borderHover: 'hover:border-emerald-500/55',
  },
};

interface ComponentSymbolProps {
  symbolCode: string;
  category: VirtualLabCategory;
  className?: string;
}

/**
 * Pure visual schematic renderer keyed by component symbolCode.
 * Separated from component definitions so visual styling can evolve freely.
 */
export function ComponentSymbol({
  symbolCode,
  category,
  className = 'h-7 w-10',
}: ComponentSymbolProps) {
  const accent = CATEGORY_ACCENT_STYLES[category].stroke;

  const renderGlyph = () => {
    switch (symbolCode) {
      case 'SRC_WAVE':
        return (
          <>
            <line x1="2" y1="14" x2="38" y2="14" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" />
            <path
              d="M 4 14 C 8 4, 14 4, 20 14 C 26 24, 32 24, 36 14"
              fill="none"
              stroke={accent}
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </>
        );
      case 'SRC_DUAL':
        return (
          <>
            <line x1="2" y1="14" x2="38" y2="14" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" />
            <path
              d="M 4 14 C 7 6, 11 6, 14 14 C 17 22, 21 22, 24 14 C 27 6, 31 6, 36 14"
              fill="none"
              stroke={accent}
              strokeWidth="1.65"
              strokeLinecap="round"
            />
            <path
              d="M 4 14 Q 8 22, 12 14 T 20 14 T 28 14 T 36 14"
              fill="none"
              stroke={accent}
              strokeOpacity="0.45"
              strokeWidth="1.15"
              strokeLinecap="round"
            />
          </>
        );
      case 'SRC_CARR':
        return (
          <>
            <line x1="2" y1="14" x2="38" y2="14" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" />
            <path
              d="M 3 14 Q 6 5, 9 14 T 15 14 T 21 14 T 27 14 T 33 14 Q 35 19, 37 14"
              fill="none"
              stroke={accent}
              strokeWidth="1.65"
              strokeLinecap="round"
            />
          </>
        );
      case 'MOD_AM':
        return (
          <>
            <circle cx="20" cy="14" r="9.5" fill="none" stroke={accent} strokeWidth="1.6" />
            <line x1="14" y1="8" x2="26" y2="20" stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
            <line x1="26" y1="8" x2="14" y2="20" stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
            <line x1="3" y1="14" x2="10.5" y2="14" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.25" />
            <line x1="29.5" y1="14" x2="37" y2="14" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.25" />
          </>
        );
      case 'MOD_DSBSC':
        return (
          <>
            <circle cx="20" cy="14" r="9.5" fill="none" stroke={accent} strokeWidth="1.6" strokeDasharray="3 2" />
            <line x1="13.5" y1="7.5" x2="26.5" y2="20.5" stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
            <line x1="26.5" y1="7.5" x2="13.5" y2="20.5" stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
            <line x1="3" y1="14" x2="10.5" y2="14" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.25" />
            <line x1="29.5" y1="14" x2="37" y2="14" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.25" />
          </>
        );
      case 'MOD_SSB':
        return (
          <>
            <rect x="6" y="4.5" width="28" height="19" rx="3" fill="none" stroke={accent} strokeWidth="1.45" />
            <line x1="12" y1="19" x2="28" y2="19" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1" />
            <line x1="20" y1="8" x2="20" y2="19" stroke="currentColor" strokeOpacity="0.3" strokeDasharray="2 2" strokeWidth="1" />
            <path d="M 21.5 19 L 21.5 11 L 29 19" fill={accent} fillOpacity="0.2" stroke={accent} strokeWidth="1.5" strokeLinejoin="round" />
          </>
        );
      case 'MOD_FM':
        return (
          <>
            <rect x="6" y="4.5" width="28" height="19" rx="3" fill="none" stroke={accent} strokeWidth="1.5" />
            <path
              d="M 10 14 Q 13.5 7, 17 14 Q 19 19, 21 14 Q 22.5 9, 24 14 Q 25 18, 26.5 14 Q 28 8, 30 14"
              fill="none"
              stroke={accent}
              strokeWidth="1.45"
              strokeLinecap="round"
            />
          </>
        );
      case 'MOD_PM':
        return (
          <>
            <rect x="6" y="4.5" width="28" height="19" rx="3" fill="none" stroke={accent} strokeWidth="1.5" />
            <path d="M 9 14 Q 13 6, 17 14" fill="none" stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
            <path d="M 19 14 Q 23 22, 27 14 Q 29 9, 31 14" fill="none" stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
            <line x1="18" y1="7.5" x2="18" y2="20.5" stroke={accent} strokeOpacity="0.45" strokeDasharray="1.5 2" strokeWidth="1" />
          </>
        );
      case 'PROC_LPF':
        return (
          <>
            <line x1="4" y1="22" x2="36" y2="22" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" />
            <path
              d="M 6 9 L 19 9 C 24 9, 26 14, 34 21"
              fill="none"
              stroke={accent}
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <line x1="20" y1="6" x2="20" y2="22" stroke={accent} strokeOpacity="0.4" strokeDasharray="2 2" strokeWidth="1" />
          </>
        );
      case 'PROC_BPF':
        return (
          <>
            <line x1="4" y1="22" x2="36" y2="22" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" />
            <path
              d="M 6 21 C 11 19, 13 9, 17 9 L 23 9 C 27 9, 29 19, 34 21"
              fill="none"
              stroke={accent}
              strokeWidth="1.75"
              strokeLinecap="round"
            />
            <line x1="20" y1="6" x2="20" y2="22" stroke={accent} strokeOpacity="0.35" strokeDasharray="2 2" strokeWidth="1" />
          </>
        );
      case 'PROC_AMP':
        return (
          <>
            <path
              d="M 9 5 L 31 14 L 9 23 Z"
              fill="none"
              stroke={accent}
              strokeWidth="1.65"
              strokeLinejoin="round"
            />
            <line x1="2" y1="14" x2="9" y2="14" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.25" />
            <line x1="31" y1="14" x2="38" y2="14" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.25" />
          </>
        );
      case 'PROC_ENV':
        return (
          <>
            <line x1="3" y1="12" x2="11" y2="12" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.25" />
            <path d="M 11 7 L 19 12 L 11 17 Z" fill="none" stroke={accent} strokeWidth="1.5" strokeLinejoin="round" />
            <line x1="19" y1="7" x2="19" y2="17" stroke={accent} strokeWidth="1.6" strokeLinecap="round" />
            <line x1="19" y1="12" x2="37" y2="12" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.25" />
            <line x1="26" y1="12" x2="26" y2="17.5" stroke={accent} strokeWidth="1.35" />
            <line x1="22.5" y1="17.5" x2="29.5" y2="17.5" stroke={accent} strokeWidth="1.5" />
            <line x1="22.5" y1="21" x2="29.5" y2="21" stroke={accent} strokeWidth="1.5" />
            <line x1="26" y1="21" x2="26" y2="24" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.25" />
          </>
        );
      case 'PROC_COH':
        return (
          <>
            <circle cx="15" cy="14" r="7.5" fill="none" stroke={accent} strokeWidth="1.5" />
            <line x1="10.5" y1="9.5" x2="19.5" y2="18.5" stroke={accent} strokeWidth="1.4" strokeLinecap="round" />
            <line x1="19.5" y1="9.5" x2="10.5" y2="18.5" stroke={accent} strokeWidth="1.4" strokeLinecap="round" />
            <line x1="22.5" y1="14" x2="26" y2="14" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.25" />
            <rect x="26" y="8" width="10" height="12" rx="2" fill="none" stroke={accent} strokeWidth="1.4" />
            <path d="M 28.5 11.5 L 31 11.5 L 33.5 16.5" fill="none" stroke={accent} strokeWidth="1.3" strokeLinecap="round" />
          </>
        );
      case 'CH_AWGN':
        return (
          <>
            <line x1="3" y1="14" x2="10" y2="14" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.25" />
            <line x1="30" y1="14" x2="37" y2="14" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.25" />
            <path
              d="M 10 14 L 13 8 L 16 19 L 19 10 L 22 18 L 25 9 L 27.5 16 L 30 14"
              fill="none"
              stroke={accent}
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        );
      case 'CH_ATTN':
        return (
          <>
            <line x1="3" y1="14" x2="9" y2="14" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.25" />
            <line x1="31" y1="14" x2="37" y2="14" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.25" />
            <path
              d="M 9 14 L 12 9 L 16 19 L 20 9 L 24 19 L 28 9 L 31 14"
              fill="none"
              stroke={accent}
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        );
      case 'INST_SCOPE':
        return (
          <>
            <rect x="4" y="4" width="32" height="20" rx="3" fill="none" stroke={accent} strokeWidth="1.6" />
            <line x1="4" y1="14" x2="36" y2="14" stroke="currentColor" strokeOpacity="0.18" strokeWidth="0.9" />
            <line x1="20" y1="4" x2="20" y2="24" stroke="currentColor" strokeOpacity="0.18" strokeWidth="0.9" />
            <path
              d="M 7 14 C 11 6, 15 6, 20 14 C 25 22, 29 22, 33 14"
              fill="none"
              stroke={accent}
              strokeWidth="1.65"
              strokeLinecap="round"
            />
          </>
        );
      case 'INST_SPEC':
        return (
          <>
            <rect x="4" y="4" width="32" height="20" rx="3" fill="none" stroke={accent} strokeWidth="1.6" />
            <line x1="11" y1="21" x2="11" y2="14" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
            <line x1="17" y1="21" x2="17" y2="10" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
            <line x1="23" y1="21" x2="23" y2="7.5" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
            <line x1="29" y1="21" x2="29" y2="13" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
          </>
        );
      default:
        return (
          <rect x="6" y="6" width="28" height="16" rx="3" fill="none" stroke={accent} strokeWidth="1.6" />
        );
    }
  };

  return (
    <svg
      viewBox="0 0 40 28"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      {renderGlyph()}
    </svg>
  );
}
