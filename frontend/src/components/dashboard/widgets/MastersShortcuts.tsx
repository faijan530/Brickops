import { ShortcutCard } from "../cards/ShortcutCard";

export function MastersShortcuts() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <h3 className="mb-3 text-xl font-semibold text-[#0F172A]">Masters Shortcuts</h3>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
        <ShortcutCard title="Brick Sizes" href="/dashboard/masters" />
        <ShortcutCard title="Materials" href="/dashboard/masters" />
        <ShortcutCard title="Units" href="/dashboard/masters" />
        <ShortcutCard title="Expense Categories" href="/dashboard/masters" />
        <ShortcutCard title="Roles" disabled />
        <ShortcutCard title="View All" href="/dashboard/masters" />
      </div>
    </section>
  );
}
