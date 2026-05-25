"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Plus, ReceiptIndianRupee, ScrollText } from "lucide-react";
import { EmptyState, ErrorState } from "@/components/feedback";
import { TableSkeleton } from "@/components/ui/loading";
import { usePlants } from "@/modules/auth/hooks";
import { useExpenseDashboard, useExpenseOfflineSync, useExpenses } from "@/modules/expense/hooks";
import { getErrorMessage } from "@/utils/error";

export default function ExpenseDashboardPage() {
  useExpenseOfflineSync();

  const plantsQuery = usePlants();
  const plants = plantsQuery.data ?? [];
  const [plantId, setPlantId] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const filters = useMemo(
    () => ({
      plantId: plantId === "ALL" ? undefined : plantId,
      dateFrom: dateFrom ? new Date(`${dateFrom}T00:00:00.000Z`).toISOString() : undefined,
      dateTo: dateTo ? new Date(`${dateTo}T23:59:59.999Z`).toISOString() : undefined
    }),
    [dateFrom, dateTo, plantId]
  );

  const dashboardQuery = useExpenseDashboard(filters);
  const recentExpensesQuery = useExpenses({ plantId: filters.plantId, page: 1, pageSize: 10 });

  return (
    <div className="space-y-6 pb-20 md:pb-6">
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-slate-900">Expense Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">Track daily operations spend with offline-safe field entry and immutable history.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard/expenses/reports" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700">
            <ScrollText className="h-4 w-4" />
            Reports
          </Link>
          <Link href="/dashboard/expenses/new" className="inline-flex items-center gap-2 rounded-xl bg-[#C2410C] px-4 py-2 text-sm font-medium text-white">
            <Plus className="h-4 w-4" />
            New Expense
          </Link>
        </div>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 md:grid-cols-3">
          <select className="rounded-xl border border-slate-300 px-3 py-2 text-sm" value={plantId} onChange={(e) => setPlantId(e.target.value)}>
            <option value="ALL">All Plants</option>
            {plants.map((plant) => (
              <option key={plant.id} value={plant.id}>
                {plant.name}
              </option>
            ))}
          </select>
          <input type="date" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          <input type="date" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
      </section>

      {dashboardQuery.error ? <ErrorState message={getErrorMessage(dashboardQuery.error, "Unable to load expense dashboard.")} /> : null}
      {dashboardQuery.isCachedFallback ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Offline mode: showing cached dashboard. Last synced at {dashboardQuery.lastDashboardSyncAt ? new Date(dashboardQuery.lastDashboardSyncAt).toLocaleString() : "unknown"}.
        </div>
      ) : null}

      {dashboardQuery.isLoading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <TableSkeleton columns={4} rows={3} />
        </div>
      ) : !dashboardQuery.data ? (
        <EmptyState title="No Expense Data" description="Expense dashboard will appear after the first expense is recorded." />
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Today's Expense" value={dashboardQuery.data.todayExpense} tone="rose" />
            <KpiCard label="This Month" value={dashboardQuery.data.monthlyExpense} tone="amber" />
            <KpiCard label="Today's Entries" value={dashboardQuery.data.todayExpenseCount} tone="blue" />
            <KpiCard label="Monthly Entries" value={dashboardQuery.data.monthlyExpenseCount} tone="emerald" />
          </section>

          <section className="grid gap-4 xl:grid-cols-2">
            <article className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="text-lg font-semibold text-slate-900">Top Category</h2>
              {dashboardQuery.data.topCategory ? (
                <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-sm text-amber-900">{dashboardQuery.data.topCategory.categoryName}</p>
                  <p className="mt-1 text-3xl font-semibold text-amber-950">Rs. {dashboardQuery.data.topCategory.amount.toLocaleString()}</p>
                </div>
              ) : (
                <p className="mt-3 text-sm text-slate-500">No category trends yet.</p>
              )}
            </article>

            <article className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="text-lg font-semibold text-slate-900">Plant-wise Expense</h2>
              <div className="mt-3 space-y-2">
                {dashboardQuery.data.plantBreakdown.length === 0 ? (
                  <p className="text-sm text-slate-500">No plant totals available.</p>
                ) : (
                  dashboardQuery.data.plantBreakdown.map((row) => (
                    <div key={row.plantId} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-sm">
                      <div>
                        <p className="font-medium text-slate-900">{row.plantName}</p>
                        <p className="text-slate-500">{row.expenseCount} entries</p>
                      </div>
                      <span className="font-semibold text-slate-900">Rs. {row.amount.toLocaleString()}</span>
                    </div>
                  ))
                )}
              </div>
            </article>
          </section>

          <section className="grid gap-4 xl:grid-cols-[1.15fr,0.85fr]">
            <article className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="text-lg font-semibold text-slate-900">Category Breakdown</h2>
              <div className="mt-3 space-y-2">
                {dashboardQuery.data.categoryBreakdown.length === 0 ? (
                  <p className="text-sm text-slate-500">No expense categories with activity.</p>
                ) : (
                  dashboardQuery.data.categoryBreakdown.map((row) => (
                    <div key={row.categoryId} className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-900">{row.categoryName}</span>
                        <span className="font-semibold text-slate-900">Rs. {row.amount.toLocaleString()}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">{row.expenseCount} entries</p>
                    </div>
                  ))
                )}
              </div>
            </article>

            <article className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="text-lg font-semibold text-slate-900">Recent Expenses</h2>
              {recentExpensesQuery.isLoading ? (
                <TableSkeleton columns={2} rows={5} />
              ) : recentExpensesQuery.data?.rows.length ? (
                <div className="mt-3 space-y-2">
                  {recentExpensesQuery.data.rows.map((row) => (
                    <Link key={row.id} href={`/dashboard/expenses/${row.id}`} className="block rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 hover:border-[#C2410C]">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-900">{row.category?.name ?? "Expense"}</span>
                        <span className="font-semibold text-slate-900">Rs. {Number(row.amount).toLocaleString()}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {row.plant?.name ?? "Plant"} • {new Date(row.expenseDate).toLocaleDateString()} • {row.status}
                      </p>
                    </Link>
                  ))}
                </div>
              ) : (
                <EmptyState title="No Recent Expenses" description="Recent expense history will show here." />
              )}
            </article>
          </section>
        </>
      )}
    </div>
  );
}

function KpiCard({ label, value, tone }: { label: string; value: number; tone: "rose" | "amber" | "blue" | "emerald" }) {
  const toneClass = {
    rose: "border-rose-200 bg-rose-50 text-rose-900",
    amber: "border-amber-200 bg-amber-50 text-amber-900",
    blue: "border-blue-200 bg-blue-50 text-blue-900",
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-900"
  }[tone];
  return (
    <article className={`rounded-2xl border p-4 ${toneClass}`}>
      <p className="text-sm">{label}</p>
      <p className="mt-1 text-2xl font-semibold">
        <ReceiptIndianRupee className="mr-1 inline h-5 w-5" />
        {value.toLocaleString()}
      </p>
    </article>
  );
}
