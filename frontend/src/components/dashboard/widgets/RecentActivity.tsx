import { EmptyState } from "./EmptyState";

export function RecentActivity() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <h3 className="mb-3 text-xl font-semibold text-[#0F172A]">Recent Activity</h3>
      <EmptyState
        title="No operational activity yet"
        description="Once you start using modules, your activity will appear here."
      />
    </section>
  );
}
