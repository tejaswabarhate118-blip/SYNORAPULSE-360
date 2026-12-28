export function SkeletonLine({ className = 'h-3.5 w-full' }) {
  return (
    <div
      className={`animate-pulse rounded bg-slate-200/80 ${className}`}
      aria-hidden="true"
    />
  );
}

export function SkeletonList({ rows = 4 }) {
  return (
    <div className="space-y-3 py-1" role="status" aria-label="Loading...">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-3 py-2">
          <div className="h-8 w-8 shrink-0 animate-pulse rounded-md bg-slate-200/80" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <SkeletonLine className="h-3.5 w-2/3" />
            <SkeletonLine className="h-2.5 w-1/3" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading items...</span>
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm" role="status" aria-label="Loading...">
      <SkeletonLine className="h-3 w-24" />
      <SkeletonLine className="mt-3 h-6 w-1/2" />
      <SkeletonLine className="mt-4 h-3 w-full" />
      <SkeletonLine className="mt-2 h-3 w-4/5" />
      <span className="sr-only">Loading card...</span>
    </div>
  );
}

export function SkeletonTable({ rows = 5, cols = 4 }) {
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white" role="status" aria-label="Loading table...">
      <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: cols }).map((_, i) => (
          <SkeletonLine key={i} className="h-3 w-3/4" />
        ))}
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, r) => (
          <div
            key={r}
            className="grid gap-4 px-4 py-3.5"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: cols }).map((__, c) => (
              <SkeletonLine key={c} className={`h-3.5 ${c === 0 ? 'w-4/5' : 'w-2/3'}`} />
            ))}
          </div>
        ))}
      </div>
      <span className="sr-only">Loading table rows...</span>
    </div>
  );
}
