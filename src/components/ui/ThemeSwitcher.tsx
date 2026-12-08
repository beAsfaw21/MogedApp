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
      className={`inline-flex items-center rounded-xl border border-[#c2cfe0] bg-[#dbe6f7] md:border-[#dce1e6] md:bg-[#f3f2ee] p-0.5 dark:border-[#735a79]/55 dark:bg-[#241928]/85 shrink-0 ${
        compact ? 'min-h-[40px]' : 'min-h-[40px] sm:min-h-[42px]'
      }`}
    >
      <button
        type="button"
        onClick={() => setTheme('dark')}
        aria-pressed={theme === 'dark'}
        aria-label="Dark theme"
        className={`inline-flex items-center justify-center gap-1 rounded-lg font-medium dark:font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#087f8c] dark:focus-visible:outline-[#35c6c8] ${
          compact
            ? 'min-h-[36px] px-2 text-xs'
            : 'min-h-[36px] px-2.5 dark:lg:px-2 dark:xl:px-2.5 text-xs sm:text-[13px]'
        } ${
          theme === 'dark'
            ? 'bg-[#4e3b53] text-[#47d3d5] ring-1 ring-[#35c6c8]/40 shadow-[inset_0_1px_0_rgba(255,244,252,0.08)]'
            : 'text-[#344763] hover:text-[#17243a] md:text-[#586779] md:hover:text-[#17243a] dark:text-[#f5edf4]/82 dark:hover:text-[#f5edf4]'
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
        className={`inline-flex items-center justify-center gap-1 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#087f8c] dark:focus-visible:outline-[#35c6c8] ${
          compact
            ? 'min-h-[36px] px-2 text-xs'
            : 'min-h-[36px] px-2.5 dark:lg:px-2 dark:xl:px-2.5 text-xs sm:text-[13px]'
        } ${
          theme === 'light'
            ? 'bg-white text-[#087f8c] shadow-xs ring-1 ring-[#c2cfe0] md:ring-[#dce1e6]'
            : 'text-[#344763] hover:text-[#17243a] md:text-[#586779] md:hover:text-[#17243a] dark:text-[#f5edf4]/85 dark:hover:text-[#f5edf4]'
        }`}
      >
        <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Light</span>
      </button>
    </div>
  );
}
