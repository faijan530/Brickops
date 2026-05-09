type TableSkeletonProps = {
  rows?: number;
  columns?: number;
  className?: string;
};

export function TableSkeleton({ rows = 6, columns = 3, className = "" }: TableSkeletonProps) {
  return (
    <div className={`overflow-hidden rounded-2xl border border-slate-200 bg-white ${className}`} aria-busy="true">
      <div className="grid gap-3 border-b border-slate-200 px-4 py-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {Array.from({ length: columns }).map((_, idx) => (
          <div key={idx} className="h-4 rounded bg-slate-200/90 motion-safe:animate-pulse" />
        ))}
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="grid gap-3 px-4 py-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {Array.from({ length: columns }).map((__, cellIdx) => (
              <div key={cellIdx} className="h-4 rounded bg-slate-100 motion-safe:animate-pulse" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
