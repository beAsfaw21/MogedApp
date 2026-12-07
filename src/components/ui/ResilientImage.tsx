import { useState } from 'react';
import { Radio } from 'lucide-react';

interface ResilientImageProps {
  src?: string;
  alt: string;
  fallbackTitle: string;
  className?: string;
}

export function ResilientImage({ src, alt, fallbackTitle, className = '' }: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#edf3fa] via-[#e4edf8] to-[#dbe6f5] dark:from-slate-900 dark:via-[#0d1527] dark:to-[#111e38] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-[#087f8c]/35 bg-[#e3f4f6] text-[#066d78] dark:border-cyan-500/30 dark:bg-cyan-500/10 dark:text-cyan-400">
          <Radio className="h-5 w-5" aria-hidden="true" />
        </div>
        <span className="font-display text-sm font-medium text-[#243652] dark:text-slate-300">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
