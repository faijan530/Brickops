"use client";

import { useMemo, useState } from "react";
import { EmptyState, ErrorState } from "@/components/feedback";
import { TableSkeleton } from "@/components/ui/loading";
import { usePlants } from "@/modules/auth/hooks";
import { useDailyExpenseReport, useMonthlyExpenseReport, usePlantWiseExpenseReport } from "@/modules/expense/hooks";
import { useExpenseCategories } from "@/modules/master-data/hooks";
import { getErrorMessage } from "@/utils/error";

type ReportMode = "daily" | "monthly" | "plant-wise";

export default function ExpenseReportsPage() {
  const plants = usePlants().data ?? [];
  const categories = useExpenseCategories().data ?? [];
  const [mode, setMode] = useState<ReportMode>("daily");
  const [plantId, setPlantId] = useState("ALL");
  const [categoryId, setCategoryId] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const params = useMemo(
    () => ({
      plantId: plantId === "ALL" ? undefined : plantId,
      categoryId: categoryId === "ALL" ? undefined : categoryId,
      dateFrom: dateFrom ? new Date(`${dateFrom}T00:00:00.000Z`).toISOString() : undefined,
      dateTo: dateTo ? new Date(`${dateTo}T23:59:59.999Z`).toISOString() : undefined
    }),
    [categoryId, dateFrom, dateTo, plantId]
  );

  const dailyQuery = useDailyExpenseReport(params);
  const monthlyQuery = useMonthlyExpenseReport(params);
  const plantWiseQuery = usePlantWiseExpenseReport(params);

  const activeQuery = mode === "daily" ? dailyQuery : mode === "monthly" ? monthlyQuery : plantWiseQuery;

  return (
    <div className="space-y-6 pb-16">
      <header>
        <h1 className="text-3xl font-semibold text-slate-900">Expense Reports</h1>
        <p className="mt-1 text-sm text-slate-600">Deterministic views for daily, monthly, plant-wise, and category breakdown analysis.</p>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 md:grid-cols-4">
          <select className="rounded-xl border border-slate-300 px-3 py-2 text-sm" value={plantId} onChange={(e) => setPlantId(e.target.value)}>
            <option value="ALL">All Plants</option>
            {plants.map((plant) => (
              <option key={plant.id} value={plant.id}>
                {plant.name}
              </option>
            ))}
          </select>
          <select className="rounded-xl border border-slate-300 px-3 py-2 text-sm" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="ALL">All Categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          <input type="date" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          <input type="date" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {(["daily", "monthly", "plant-wise"] as ReportMode[]).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setMode(value)}
              className={`rounded-full px-4 py-2 text-sm font-medium ${mode === value ? "bg-[#C2410C] text-white" : "border border-slate-300 bg-white text-slate-700"}`}
            >
              {value === "plant-wise" ? "Plant Wise" : value[0].toUpperCase() + value.slice(1)}
            </button>
          ))}
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700"
          >
            Print / PDF
          </button>
        </div>
      </section>

      {activeQuery.error ? <ErrorState message={getErrorMessage(activeQuery.error, "Unable to load expense report.")} /> : null}
      {"isCachedFallback" in activeQuery && activeQuery.isCachedFallback ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Offline mode: showing cached report. Last synced at {"lastReportSyncAt" in activeQuery && activeQuery.lastReportSyncAt ? new Date(activeQuery.lastReportSyncAt).toLocaleString() : "unknown"}.
        </div>
      ) : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        {activeQuery.isLoading ? (
          <TableSkeleton columns={4} rows={5} />
        ) : !activeQuery.data?.length ? (
          <EmptyState title="No Report Data" description="No expense report rows available for the selected filters." />
        ) : (
          <div className="space-y-3">
            {activeQuery.data.map((row: any, index: number) => (
              <article key={`${mode}-${index}`} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
                  <h2 className="text-lg font-semibold text-slate-900">{row.date ?? row.month ?? row.plantName}</h2>
                  <p className="text-sm font-semibold text-slate-900">Rs. {Number(row.totalAmount).toLocaleString()}</p>
                </div>
                <p className="mt-1 text-sm text-slate-600">{row.expenseCount} entries</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {Object.entries(row.categories ?? {}).map(([name, value]) => (
                    <span key={name} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-700">
                      {name}: Rs. {Number(value).toLocaleString()}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
