import type { MediaKind } from '../../types/mediaLab';

export function MediaDecodePreviewSkeleton({ kind }: { kind: MediaKind }) {
  return (
    <div
      className="ml-panel ml-reveal grid gap-4 sm:gap-6 rounded-xl border p-4 sm:p-6 lg:grid-cols-12 lg:items-center"
      aria-hidden="true"
    >
      <div className="min-w-0 lg:col-span-6 space-y-3.5 sm:space-y-4">
        <div className="space-y-2">
          <div className="ml-skeleton h-3.5 w-48" />
          <div className="ml-skeleton h-6 w-3/4 max-w-xs" />
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="ml-metric-tile !bg-[var(--ml-bg-surface)] space-y-2">
              <div className="ml-skeleton h-2.5 w-16" />
              <div className="ml-skeleton h-5 w-14" />
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2.5 pt-0.5">
          <div className="ml-skeleton h-11 w-32 rounded-xl" />
          <div className="ml-skeleton h-11 w-24 rounded-xl" />
        </div>
      </div>

      <div className="min-w-0 lg:col-span-6">
        <div className="ml-card rounded-xl border p-3.5 sm:p-4 space-y-2.5">
          <div className="ml-skeleton h-4 w-40" />
          {kind === 'audio' ? (
            <div className="ml-skeleton h-12 w-full rounded-lg" />
          ) : (
            <div className="ml-skeleton aspect-video max-h-52 sm:max-h-56 w-full rounded-lg" />
          )}
        </div>
      </div>
    </div>
  );
}

export function MediaComparisonSkeleton({ kind }: { kind: MediaKind }) {
  return (
    <section
      role="status"
      aria-live="polite"
      aria-label={`Running local ${kind} transmission simulation`}
      className="ml-card ml-reveal rounded-2xl border p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--ml-border)] pb-4 sm:pb-5">
        <div className="space-y-2">
          <div className="ml-skeleton h-4 w-56" />
          <div className="ml-skeleton h-7 w-72 max-w-full" />
        </div>
        <div className="ml-skeleton h-11 w-44 rounded-xl" />
      </div>

      {kind === 'audio' ? (
        <div className="grid gap-3.5 sm:gap-5 md:grid-cols-2" aria-hidden="true">
          {[0, 1].map((idx) => (
            <div key={idx} className="ml-panel rounded-xl border p-3.5 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="ml-skeleton h-4 w-44" />
                <div className="ml-skeleton h-4 w-20" />
              </div>
              <div className="ml-skeleton h-12 w-full rounded-lg" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:gap-5 md:grid-cols-3" aria-hidden="true">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="ml-panel rounded-xl border p-3.5 sm:p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="ml-skeleton h-4 w-32" />
                <div className="ml-skeleton h-4 w-16" />
              </div>
              <div className="ml-skeleton aspect-video w-full rounded-lg" />
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 sm:grid-cols-3 lg:grid-cols-6" aria-hidden="true">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="ml-metric-tile space-y-2">
            <div className="ml-skeleton h-3 w-20" />
            <div className="ml-skeleton h-6 w-16" />
          </div>
        ))}
      </div>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2" aria-hidden="true">
        {[0, 1].map((idx) => (
          <div key={idx} className="ml-panel rounded-xl border p-3.5 sm:p-5 space-y-3">
            <div className="ml-skeleton h-4 w-48" />
            <div className="ml-skeleton h-36 w-full rounded-xl" />
          </div>
        ))}
      </div>
    </section>
  );
}
