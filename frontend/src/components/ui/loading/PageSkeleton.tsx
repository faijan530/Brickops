import { CardSkeleton } from "./CardSkeleton";
import { TableSkeleton } from "./TableSkeleton";

type PageSkeletonProps = {
  title?: string;
};

export function PageSkeleton({ title = "Loading..." }: PageSkeletonProps) {
  return (
    <div className="min-h-screen bg-[#F8FAFC] p-6">
      <div className="mx-auto max-w-6xl">
        <p className="text-sm font-medium text-[#C2410C]">{title}</p>
        <div className="mt-3 h-9 w-72 rounded-md bg-slate-200 motion-safe:animate-pulse" />
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
        <TableSkeleton className="mt-6" rows={5} />
      </div>
    </div>
  );
}
