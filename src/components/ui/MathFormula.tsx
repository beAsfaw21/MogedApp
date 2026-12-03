import { useMemo } from 'react';
import katex from 'katex';

interface MathFormulaProps {
  latex: string;
  displayMode?: boolean;
  variant?: 'inline' | 'display' | 'hero';
  ariaLabel?: string;
  className?: string;
}

export function MathFormula({
  latex,
  displayMode = false,
  variant,
  ariaLabel,
  className = '',
}: MathFormulaProps) {
  const isBlock = displayMode || variant === 'display' || variant === 'hero';
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode: isBlock,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return null;
    }
  }, [latex, isBlock]);

  if (!html) {
    return (
      <code className={`font-mono text-base text-cyan-300 ${className}`}>
        {latex}
      </code>
    );
  }

  if (isBlock) {
    const scaleClass =
      variant === 'hero'
        ? 'text-[1.12rem] sm:text-[1.24rem]'
        : 'text-[1.03rem] sm:text-[1.12rem]';

    return (
      <div
        role="math"
        aria-label={ariaLabel ?? latex}
        className={`moged-math-scroll py-1 ${scaleClass} ${className}`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <span
      role="math"
      aria-label={ariaLabel ?? latex}
      className={`inline-block max-w-full overflow-x-auto align-middle ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
