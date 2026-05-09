type TableSkeletonProps = {
  rows?: number;
  className?: string;
};

export function TableSkeleton({ rows = 6, className = "" }: TableSkeletonProps) {
  return (
    <div className={`overflow-hidden rounded-2xl border border-slate-200 bg-white ${className}`}>
      <div className="grid grid-cols-3 gap-3 border-b border-slate-200 px-4 py-3">
        <div className="h-4 w-2/3 rounded bg-slate-200 motion-safe:animate-pulse" />
        <div className="h-4 w-1/2 rounded bg-slate-200 motion-safe:animate-pulse" />
        <div className="h-4 w-1/3 rounded bg-slate-200 motion-safe:animate-pulse" />
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="grid grid-cols-3 gap-3 px-4 py-3">
            <div className="h-4 w-4/5 rounded bg-slate-100 motion-safe:animate-pulse" />
            <div className="h-4 w-3/5 rounded bg-slate-100 motion-safe:animate-pulse" />
            <div className="h-4 w-2/5 rounded bg-slate-100 motion-safe:animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}
