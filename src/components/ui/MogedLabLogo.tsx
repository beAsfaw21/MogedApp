import { useId } from 'react';

interface MogedLabLogoMarkProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<MogedLabLogoMarkProps['size']>, { box: string; icon: string }> = {
  sm: {
    box: 'h-8 w-8 rounded-lg',
    icon: 'h-5 w-5',
  },
  md: {
    box: 'h-9 w-9 rounded-lg',
    icon: 'h-5.5 w-5.5',
  },
  lg: {
    box: 'h-10 w-10 sm:h-11 sm:w-11 rounded-xl',
    icon: 'h-6 w-6',
  },
};

/**
 * Official MogedLab Precision Oscilloscope Wave Crest Emblem.
 * Shared across mobile and desktop headers, home brand presentation, and footer.
 */
export function MogedLabLogoMark({ size = 'md', className = '' }: MogedLabLogoMarkProps) {
  const rawId = useId();
  const gradientId = `mogedLogoStroke-${rawId.replace(/:/g, '')}`;
  const dims = SIZE_CLASSES[size];

  return (
    <span
      className={`relative flex shrink-0 items-center justify-center border border-cyan-600/30 bg-white shadow-xs transition-colors group-hover:border-cyan-600/60 dark:border-cyan-400/35 dark:bg-[#0b1326] dark:shadow-inner dark:shadow-cyan-500/15 dark:group-hover:border-cyan-400/65 ${dims.box} ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className={`${dims.icon} text-slate-400/40 dark:text-slate-400/25`}
      >
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0284c7" />
            <stop offset="50%" stopColor="#06b6d4" />
            <stop offset="100%" stopColor="#6366f1" />
          </linearGradient>
        </defs>
        <line
          x1="2"
          y1="12"
          x2="22"
          y2="12"
          stroke="currentColor"
          strokeWidth="1"
        />
        <path
          d="M2.5 12 C4.5 12, 5.5 6.5, 7.5 6.5 C9.5 6.5, 10 17.5, 12 17.5 C14 17.5, 14.5 5, 16.5 5 C18.5 5, 19.5 12, 21.5 12"
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
