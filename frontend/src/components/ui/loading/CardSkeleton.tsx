type CardSkeletonProps = {
  className?: string;
};

export function CardSkeleton({ className = "" }: CardSkeletonProps) {
  return (
    <div className={`rounded-2xl border border-slate-200 bg-white p-5 ${className}`}>
      <div className="h-6 w-2/5 rounded-md bg-slate-200 motion-safe:animate-pulse" />
      <div className="mt-4 h-4 w-full rounded bg-slate-100 motion-safe:animate-pulse" />
      <div className="mt-2 h-4 w-4/5 rounded bg-slate-100 motion-safe:animate-pulse" />
      <div className="mt-6 h-10 w-full rounded-xl bg-slate-200 motion-safe:animate-pulse" />
    </div>
  );
}
