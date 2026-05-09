import { CardSkeleton, TableSkeleton } from "@/components/ui/loading";

export function DashboardWorkspaceSkeleton() {
  return (
    <div className="space-y-4">
      <CardSkeleton className="h-[220px]" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, idx) => (
          <CardSkeleton key={idx} />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <TableSkeleton rows={4} />
        <TableSkeleton rows={4} />
      </div>
    </div>
  );
}
