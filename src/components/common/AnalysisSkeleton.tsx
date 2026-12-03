interface AnalysisSkeletonProps {
  mode: 'parsing' | 'classifying';
}

export function AnalysisSkeleton({ mode }: AnalysisSkeletonProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="hard-edge-card rounded-2xl p-5 sm:p-6 space-y-4"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-2 flex-1">
          <div className="skeleton-shimmer h-3 w-36 rounded-md" />
          <div className="skeleton-shimmer h-5 w-64 max-w-full rounded-md" />
        </div>
        <span className="font-mono text-[11px] text-muted uppercase tracking-wider">
          {mode === 'parsing' ? 'Extrayendo JSON estricto…' : 'Evaluando métricas con IA…'}
        </span>
      </div>

      {mode === 'parsing' ? (
        <div className="space-y-2.5 pt-2">
          <div className="grid grid-cols-3 gap-3">
            <div className="skeleton-shimmer h-10 rounded-xl" />
            <div className="skeleton-shimmer h-10 rounded-xl" />
            <div className="skeleton-shimmer h-10 rounded-xl" />
          </div>
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-2">
              <div className="skeleton-shimmer col-span-5 h-9 rounded-lg" />
              <div className="skeleton-shimmer col-span-5 h-9 rounded-lg" />
              <div className="skeleton-shimmer col-span-2 h-9 rounded-lg" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3 pt-1">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="rounded-xl border border-subtle bg-surface p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="skeleton-shimmer h-4 w-24 rounded-md" />
                <div className="skeleton-shimmer h-5 w-16 rounded-full" />
              </div>
              <div className="skeleton-shimmer h-3 w-full rounded-md" />
              <div className="skeleton-shimmer h-3 w-5/6 rounded-md" />
              <div className="skeleton-shimmer h-3 w-2/3 rounded-md" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
