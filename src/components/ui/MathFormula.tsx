import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import katex from 'katex';

interface MathFormulaProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
}

export function MathFormula({ latex, displayMode = false, className = '' }: MathFormulaProps) {
  const hostRef = useRef<HTMLSpanElement | null>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);

  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return null;
    }
  }, [latex, displayMode]);

  useEffect(() => {
    if (!displayMode) return;
    const host = hostRef.current;
    if (!host) return;

    const measure = () => {
      const displayEl = host.querySelector('.katex-display') as HTMLElement | null;
      const target = displayEl ?? host;
      setIsOverflowing(target.scrollWidth > target.clientWidth + 4);
    };

    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(host);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [displayMode, html]);

  if (!html) {
    return (
      <code className={`font-mono text-sm text-[#066d78] dark:text-[#47d3d5] break-words ${className}`}>
        {latex}
      </code>
    );
  }

  if (!displayMode) {
    return (
      <span
        className={`inline max-w-full align-baseline ${className}`.trim()}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <span className={`block w-full max-w-full min-w-0 ${className}`.trim()}>
      <span
        ref={hostRef}
        className="block w-full max-w-full min-w-0"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {isOverflowing && (
        <span className="mt-1 flex md:hidden items-center justify-end gap-1 font-mono text-[11px] text-[#066d78]/85 dark:text-[#47d3d5]/85 select-none">
          <span>Swipe equation horizontally</span>
          <span aria-hidden="true">&rarr;</span>
        </span>
      )}
    </span>
  );
}

interface MathTextProps {
  text: string;
  className?: string;
}

/**
 * Renders plain prose that may contain inline `$...$` LaTeX math segments
 * cleanly via KaTeX without disturbing ordinary prose text.
 */
export function MathText({ text, className }: MathTextProps) {
  const parts = useMemo(() => {
    if (!text.includes('$')) {
      return [{ type: 'text' as const, value: text }];
    }
    const tokens: Array<{ type: 'text' | 'math'; value: string }> = [];
    const regex = /\$([^$]+)\$/g;
    let lastIdx = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIdx) {
        tokens.push({ type: 'text', value: text.slice(lastIdx, match.index) });
      }
      tokens.push({ type: 'math', value: match[1] });
      lastIdx = regex.lastIndex;
    }
    if (lastIdx < text.length) {
      tokens.push({ type: 'text', value: text.slice(lastIdx) });
    }
    return tokens;
  }, [text]);

  if (parts.length === 1 && parts[0].type === 'text') {
    return className ? <span className={className}>{text}</span> : <>{text}</>;
  }

  return (
    <span className={className}>
      {parts.map((part, idx) =>
        part.type === 'math' ? (
          <MathFormula key={idx} latex={part.value} />
        ) : (
          <Fragment key={idx}>{part.value}</Fragment>
        )
      )}
    </span>
  );
}
