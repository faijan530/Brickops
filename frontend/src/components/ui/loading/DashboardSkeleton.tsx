import { CardSkeleton } from "./CardSkeleton";
import { TableSkeleton } from "./TableSkeleton";

type DashboardSkeletonProps = {
  title?: string;
};

export function DashboardSkeleton({ title = "Loading dashboard" }: DashboardSkeletonProps) {
  return (
    <div className="h-screen overflow-hidden bg-[#F8FAFC]" aria-busy="true" aria-live="polite">
      <div className="flex h-full">
        <aside className="hidden h-full w-[272px] flex-shrink-0 border-r border-[#8D3340] bg-[#7A1F2B] p-3 lg:block">
          <div className="h-8 w-36 rounded bg-[#C88B94]/35 motion-safe:animate-pulse" />
          <div className="mt-4 h-24 rounded-xl bg-[#6A1A25] motion-safe:animate-pulse" />
          <div className="mt-4 space-y-2">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div key={idx} className="h-10 rounded-xl bg-[#6A1A25]/85 motion-safe:animate-pulse" />
            ))}
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <header className="sticky top-0 z-20 h-[72px] border-b border-slate-200 bg-white px-4 sm:px-6">
            <div className="flex h-full items-center justify-between">
              <div>
                <p className="h-6 w-40 rounded bg-slate-200 motion-safe:animate-pulse" />
                <p className="mt-2 h-4 w-56 rounded bg-slate-100 motion-safe:animate-pulse" />
              </div>
              <div className="flex items-center gap-2">
                <div className="h-10 w-56 rounded-xl bg-slate-100 motion-safe:animate-pulse" />
                <div className="h-10 w-10 rounded-full bg-slate-100 motion-safe:animate-pulse" />
              </div>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-[1400px] space-y-4 p-4 sm:p-6">
              <p className="text-sm font-medium text-[#C2410C]">{title}</p>
              <CardSkeleton className="h-[180px]" />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <CardSkeleton key={idx} />
                ))}
              </div>
              <div className="grid gap-4 xl:grid-cols-2">
                <TableSkeleton rows={5} columns={6} />
                <TableSkeleton rows={5} columns={5} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
