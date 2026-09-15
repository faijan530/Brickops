"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, ExternalLink, Filter, History, UserRound, X } from "lucide-react";
import { useDashboardLayoutContext } from "@/components/dashboard/layout";
import { ActivityCategory, ActivityRowDto } from "@/modules/activity/api";
import { useActivity, useActivityActors } from "@/modules/activity/hooks";
import { getErrorMessage } from "@/utils/error";

const allCategories: Array<{ value: ActivityCategory; label: string }> = [
  { value: "PRODUCTION", label: "Production" },
  { value: "SALES", label: "Sales" },
  { value: "PURCHASES", label: "Purchases" },
  { value: "EXPENSES", label: "Expenses" },
  { value: "PAYMENTS", label: "Payments" },
  { value: "INVENTORY", label: "Inventory" },
  { value: "LABOUR", label: "Labour" },
  { value: "PLANT", label: "Plant" },
  { value: "STAFF", label: "Staff" }
];

function visibleCategories(roleName: string) {
  if (roleName === "Supervisor") return allCategories.filter((row) => ["PRODUCTION", "INVENTORY", "LABOUR", "PLANT"].includes(row.value));
  if (roleName === "Accountant") return allCategories.filter((row) => ["SALES", "PURCHASES", "EXPENSES", "PAYMENTS", "PLANT"].includes(row.value));
  return allCategories;
}

export default function ActivityCenterPage() {
  const searchParams = useSearchParams();
  const { plants, activePlant, roleName } = useDashboardLayoutContext();
  const categories = useMemo(() => visibleCategories(roleName), [roleName]);
  const initialPlantId = useMemo(() => {
    const requested = searchParams.get("plantId") ?? "";
    return requested && plants.some((plant) => plant.id === requested) ? requested : "";
  }, [plants, searchParams]);
  const [selectedPlantId, setSelectedPlantId] = useState<string | null>(null);
  const [actorUserId, setActorUserId] = useState("");
  const [category, setCategory] = useState<ActivityCategory | "">("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ActivityRowDto | null>(null);

  const effectivePlantId = selectedPlantId !== null ? selectedPlantId : initialPlantId;
  const actorsQuery = useActivityActors(effectivePlantId || undefined);
  const query = useActivity({
    plantId: effectivePlantId || undefined,
    actorUserId: actorUserId || undefined,
    category: category || undefined,
    from: from || undefined,
    to: to || undefined,
    page,
    pageSize: 30
  });

  const rows = query.data?.rows ?? [];
  const totalPages = Math.max(1, Math.ceil((query.data?.total ?? 0) / (query.data?.pageSize ?? 30)));
  const grouped = useMemo(() => groupRows(rows), [rows]);
  const resetPage = () => setPage(1);

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold text-slate-950">Activity Center</h1>
              <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">{query.data?.total ?? 0}</span>
            </div>
            <p className="mt-1 text-sm text-slate-600">Track who did what and where. Low-value page views, token refreshes and technical noise are intentionally excluded.</p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <FilterSelect label="Plant" value={effectivePlantId} onChange={(value) => { setSelectedPlantId(value); setActorUserId(""); resetPage(); }}>
            <option value="">All allowed plants</option>
            {plants.map((plant) => <option key={plant.id} value={plant.id}>{plant.name}</option>)}
          </FilterSelect>
          <FilterSelect label="Person" value={actorUserId} onChange={(value) => { setActorUserId(value); resetPage(); }}>
            <option value="">All people</option>
            {(actorsQuery.data ?? []).map((person) => <option key={person.id} value={person.id}>{person.fullName}</option>)}
          </FilterSelect>
          <FilterSelect label="Activity" value={category} onChange={(value) => { setCategory(value as ActivityCategory | ""); resetPage(); }}>
            <option value="">All activities</option>
            {categories.map((row) => <option key={row.value} value={row.value}>{row.label}</option>)}
          </FilterSelect>
          <label className="text-xs font-semibold text-slate-600">From
            <input type="date" value={from} onChange={(event) => { setFrom(event.target.value); resetPage(); }} className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900" />
          </label>
          <label className="text-xs font-semibold text-slate-600">To
            <input type="date" value={to} onChange={(event) => { setTo(event.target.value); resetPage(); }} className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900" />
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <Filter className="h-3.5 w-3.5" />
          <span>{effectivePlantId ? plants.find((p) => p.id === effectivePlantId)?.name : "All allowed plants"}</span>
          <span>·</span>
          <span>{activePlant?.name ? `Active workspace: ${activePlant.name}` : "No active plant"}</span>
        </div>
      </section>

      {query.isError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{getErrorMessage(query.error, "Activity could not be loaded.")}</div>
      ) : null}

      <section className="rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="font-semibold text-slate-950">Activity</h3>
            <p className="mt-0.5 text-xs text-slate-500">{query.data?.total ?? 0} matching event{query.data?.total === 1 ? "" : "s"}</p>
          </div>
          {query.isFetching ? <span className="text-xs font-medium text-slate-500">Refreshing…</span> : null}
        </div>

        {query.isLoading ? (
          <div className="p-5 text-sm text-slate-500">Loading activity…</div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center">
            <History className="mx-auto h-7 w-7 text-slate-300" />
            <p className="mt-3 font-semibold text-slate-800">No activity matches these filters</p>
            <p className="mt-1 text-sm text-slate-500">New business activity will appear here automatically.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {grouped.map((group) => (
              <div key={group.label}>
                <div className="bg-slate-50 px-5 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{group.label}</div>
                {group.rows.map((row) => (
                  <button key={row.id} type="button" onClick={() => setSelected(row)} className="flex w-full items-start gap-3 px-5 py-4 text-left transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-400">
                    <span className="mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600"><UserRound className="h-4 w-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-semibold text-slate-900">{row.actor?.name ?? "System"}</span>
                        <span className="text-xs text-slate-400">·</span>
                        <span className="text-xs font-medium text-slate-500">{row.plant?.name ?? "Tenant-wide"}</span>
                      </span>
                      <span className="mt-1 block text-sm font-medium text-slate-800">{row.title}</span>
                      {row.detail ? <span className="mt-0.5 block text-sm text-slate-600">{row.detail}</span> : null}
                    </span>
                    <span className="flex-shrink-0 text-xs text-slate-500">{formatTime(row.occurredAt)}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
          <button type="button" disabled={page <= 1 || query.isFetching} onClick={() => setPage((value) => Math.max(1, value - 1))} className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-700 disabled:opacity-40"><ChevronLeft className="h-4 w-4" /> Previous</button>
          <span className="text-xs font-medium text-slate-500">Page {page} of {totalPages}</span>
          <button type="button" disabled={page >= totalPages || query.isFetching} onClick={() => setPage((value) => value + 1)} className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-700 disabled:opacity-40">Next <ChevronRight className="h-4 w-4" /></button>
        </div>
      </section>

      {selected ? <ActivityDetail row={selected} onClose={() => setSelected(null)} /> : null}
    </div>
  );
}

function FilterSelect({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: React.ReactNode }) {
  return <label className="text-xs font-semibold text-slate-600">{label}<select value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900">{children}</select></label>;
}

function ActivityDetail({ row, onClose }: { row: ActivityRowDto; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/30" role="dialog" aria-modal="true" aria-label="Activity details" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <aside className="mt-auto h-auto max-h-[86vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:mt-0 sm:h-full sm:max-h-none sm:max-w-md sm:rounded-none">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#C2410C]">{row.category}</p>
            <h3 className="mt-1 text-xl font-semibold text-slate-950">{row.title}</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100" aria-label="Close details"><X className="h-5 w-5" /></button>
        </div>

        {row.detail ? <div className="mt-4 rounded-2xl bg-orange-50 p-4 text-sm font-semibold text-orange-950">{row.detail}</div> : null}

        <dl className="mt-5 divide-y divide-slate-100 rounded-2xl border border-slate-200 px-4">
          <DetailRow label="Person" value={row.actor?.name ?? "System"} />
          <DetailRow label="Plant" value={row.plant?.name ?? "Tenant-wide"} />
          <DetailRow label="Time" value={formatDateTime(row.occurredAt)} />
          <DetailRow label="Event" value={row.action.replaceAll("_", " ")} />
        </dl>

        <Link href={row.href} onClick={onClose} className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white">
          Open relevant screen <ExternalLink className="h-4 w-4" />
        </Link>
        <p className="mt-3 text-center text-xs text-slate-400">Technical audit payloads are intentionally hidden from this business view.</p>
      </aside>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return <div className="flex items-start justify-between gap-4 py-3"><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt><dd className="text-right text-sm font-medium text-slate-800">{value}</dd></div>;
}

function groupRows(rows: ActivityRowDto[]) {
  const groups = new Map<string, ActivityRowDto[]>();
  for (const row of rows) {
    const label = dateLabel(row.occurredAt);
    groups.set(label, [...(groups.get(label) ?? []), row]);
  }
  return [...groups.entries()].map(([label, groupedRows]) => ({ label, rows: groupedRows }));
}

function indiaDateKey(value: string | Date) {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

function dateLabel(value: string) {
  const date = new Date(value);
  const now = new Date();
  const today = indiaDateKey(now);
  const yesterdayDate = new Date(now.getTime() - 86_400_000);
  const key = indiaDateKey(date);
  if (key === today) return "Today";
  if (key === indiaDateKey(yesterdayDate)) return "Yesterday";
  return date.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric" });
}

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" });
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
