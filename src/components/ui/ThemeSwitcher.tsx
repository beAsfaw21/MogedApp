import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface ThemeSwitcherProps {
  compact?: boolean;
}

export function ThemeSwitcher({ compact = false }: ThemeSwitcherProps) {
  const { theme, setTheme } = useTheme();

  return (
    <div
      role="group"
      aria-label="Theme selection"
      className={`inline-flex items-center rounded-xl border border-white/15 bg-[#16353a]/82 p-0.5 dark:border-[#735a79]/55 dark:bg-[#241928]/85 shrink-0 ${
        compact ? 'min-h-[38px]' : 'min-h-[38px] sm:min-h-[40px]'
      }`}
    >
      <button
        type="button"
        onClick={() => setTheme('dark')}
        aria-pressed={theme === 'dark'}
        aria-label="Dark theme"
        className={`inline-flex items-center justify-center gap-1 rounded-lg font-medium dark:font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#a9d9cf] dark:focus-visible:outline-[#35c6c8] ${
        compact
          ? 'min-h-[34px] px-1.5 min-[360px]:px-2 text-[11.5px] min-[360px]:text-xs'
          : 'min-h-[34px] px-2.5 lg:px-1.5 xl:px-2.5 text-xs sm:text-[13px]'
        } ${
          theme === 'dark'
            ? 'bg-[#4e3b53] text-[#47d3d5] ring-1 ring-[#35c6c8]/40 shadow-[inset_0_1px_0_rgba(255,244,252,0.08)]'
            : 'text-[#d5e3e1] hover:text-[#f7f8f5] dark:text-[#f5edf4]/82 dark:hover:text-[#f5edf4]'
        }`}
      >
        <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Dark</span>
      </button>

      <button
        type="button"
        onClick={() => setTheme('light')}
        aria-pressed={theme === 'light'}
        aria-label="Light theme"
        className={`inline-flex items-center justify-center gap-1 rounded-lg font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#a9d9cf] dark:focus-visible:outline-[#35c6c8] ${
          compact
            ? 'min-h-[34px] px-1.5 min-[360px]:px-2 text-[11.5px] min-[360px]:text-xs'
            : 'min-h-[34px] px-2.5 lg:px-1.5 xl:px-2.5 text-xs sm:text-[13px]'
        } ${
          theme === 'light'
            ? 'font-semibold bg-[#2e636b] text-[#f7f8f5] ring-1 ring-[#a9d9cf]/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
            : 'text-[#d5e3e1] hover:text-[#f7f8f5] dark:text-[#f5edf4]/82 dark:hover:text-[#f5edf4]'
        }`}
      >
        <Sun className="h-3.5 w-3.5 shrink-0 text-[#a9d9cf] dark:text-current" aria-hidden="true" />
        <span>Light</span>
      </button>
    </div>
  );
}
