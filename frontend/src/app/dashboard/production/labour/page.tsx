"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Save } from "lucide-react";
import Link from "next/link";
import { usePlants } from "@/modules/auth/hooks";
import { useProductionStore } from "@/modules/production/store";
import { useLabourEntries, useLabourSummary, useProductions } from "@/modules/production/hooks";
import { TableSkeleton } from "@/components/ui/loading";
import { EmptyState } from "@/components/feedback";

const labourSchema = z.object({
  plantId: z.string().min(1, "Plant is required"),
  productionId: z.string().optional(),
  contractorName: z.string().optional(),
  labourGroupName: z.string().min(1, "Labour group name is required"),
  workerCount: z.coerce.number().int().positive("Worker count must be greater than zero"),
  workDate: z.string().min(1, "Work date is required"),
  wageAmount: z.coerce.number().positive("Wage must be positive"),
  notes: z.string().optional()
});

type LabourFormValues = z.infer<typeof labourSchema>;

export default function LabourTrackingPage() {
  const plantsQuery = usePlants();
  const queueLabour = useProductionStore((s) => s.queueLabour);
  const [plantFilter, setPlantFilter] = useState("");
  const [contractorFilter, setContractorFilter] = useState("");
  const [productionFilter, setProductionFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors }
  } = useForm<LabourFormValues>({
    resolver: zodResolver(labourSchema),
    defaultValues: {
      workDate: new Date().toISOString().slice(0, 10),
      workerCount: 1
    }
  });

  const activePlants = plantsQuery.data ?? [];
  const selectedPlantId = watch("plantId");

  useEffect(() => {
    if (!activePlants.length) {
      if (plantFilter) setPlantFilter("");
      return;
    }
    if (!plantFilter || !activePlants.some((plant) => plant.id === plantFilter)) {
      setPlantFilter(activePlants[0].id);
    }
  }, [activePlants, plantFilter]);

  useEffect(() => {
    if (!activePlants.length) return;
    if (!selectedPlantId) {
      setValue("plantId", activePlants[0].id, { shouldDirty: false });
    }
  }, [activePlants, selectedPlantId, setValue]);

  const productionsQuery = useProductions({ page: 1, pageSize: 200, plantId: plantFilter || undefined });
  const entriesQuery = useLabourEntries({
    plantId: plantFilter || undefined,
    contractorName: contractorFilter.trim() || undefined,
    productionId: productionFilter || undefined,
    search: search.trim() || undefined,
    page,
    pageSize
  });
  const summaryQuery = useLabourSummary({
    plantId: plantFilter || undefined,
    contractorName: contractorFilter.trim() || undefined,
    productionId: productionFilter || undefined
  });
  const entries = entriesQuery.data ?? [];
  const canGoNext = entries.length === pageSize;

  const summary = useMemo(() => {
    const data = summaryQuery.data;
    return {
      rows: data?._count?._all ?? 0,
      workers: data?._sum?.workerCount ?? 0,
      wages: Number(data?._sum?.wageAmount ?? 0)
    };
  }, [summaryQuery.data]);

  const onSubmit = (data: LabourFormValues) => {
    queueLabour({
      plantId: data.plantId,
      productionId: data.productionId || undefined,
      contractorName: data.contractorName?.trim() || undefined,
      labourGroupName: data.labourGroupName,
      workerCount: data.workerCount,
      workDate: new Date(data.workDate).toISOString(),
      wageAmount: data.wageAmount,
      notes: data.notes
    });
    reset({ workDate: new Date().toISOString().slice(0, 10), workerCount: 1, plantId: activePlants[0]?.id ?? "", labourGroupName: "", wageAmount: 0, contractorName: "", notes: "", productionId: "" });
    void entriesQuery.refetch();
    void summaryQuery.refetch();
  };

  return (
    <div className="space-y-6 pb-20 md:pb-6">
      <header className="flex items-center gap-4">
        <Link href="/dashboard/production" className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-3xl font-semibold text-slate-900">Labour Tracking</h1>
          <p className="mt-1 text-sm text-slate-600">Log labour activities, contractor details, and production-linked wages.</p>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="lg:col-span-1">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">New Labour Entry</h2>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Plant *</span>
              <select {...register("plantId")} className={`mt-1 block w-full rounded-lg border p-2 text-sm ${errors.plantId ? "border-red-500" : "border-slate-300"}`}>
                {activePlants.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              {errors.plantId ? <p className="mt-1 text-xs text-red-500">{errors.plantId.message}</p> : null}
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Production Link (Optional)</span>
              <select {...register("productionId")} className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-sm">
                <option value="">Not linked</option>
                {(productionsQuery.data ?? []).map((row) => (
                  <option key={row.id} value={row.id}>
                    {new Date(row.productionDate).toLocaleDateString()} - {row.brickSize?.name} - {Number(row.quantityProduced).toLocaleString()}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Contractor (Optional)</span>
              <input type="text" {...register("contractorName")} className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-sm" placeholder="e.g. Sharma Contractors" />
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Labour Group Name *</span>
              <input type="text" {...register("labourGroupName")} className={`mt-1 block w-full rounded-lg border p-2 text-sm ${errors.labourGroupName ? "border-red-500" : "border-slate-300"}`} placeholder="e.g. Group A" />
              {errors.labourGroupName ? <p className="mt-1 text-xs text-red-500">{errors.labourGroupName.message}</p> : null}
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Worker Count *</span>
                <input type="number" min={1} step={1} {...register("workerCount")} className={`mt-1 block w-full rounded-lg border p-2 text-sm ${errors.workerCount ? "border-red-500" : "border-slate-300"}`} />
                {errors.workerCount ? <p className="mt-1 text-xs text-red-500">{errors.workerCount.message}</p> : null}
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Work Date *</span>
                <input type="date" {...register("workDate")} className={`mt-1 block w-full rounded-lg border p-2 text-sm ${errors.workDate ? "border-red-500" : "border-slate-300"}`} />
                {errors.workDate ? <p className="mt-1 text-xs text-red-500">{errors.workDate.message}</p> : null}
              </label>
            </div>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Wage Amount (INR) *</span>
              <input type="number" step="any" {...register("wageAmount")} className={`mt-1 block w-full rounded-lg border p-2 text-sm ${errors.wageAmount ? "border-red-500" : "border-slate-300"}`} placeholder="e.g. 5000" />
              {errors.wageAmount ? <p className="mt-1 text-xs text-red-500">{errors.wageAmount.message}</p> : null}
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Notes (Optional)</span>
              <textarea {...register("notes")} rows={2} className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-sm" />
            </label>

            <button type="submit" className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#C2410C] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#9A3412]">
              <Save className="h-4 w-4" /> Save Labour Entry
            </button>
          </form>
        </section>

        <section className="lg:col-span-2 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="space-y-3 border-b border-slate-200 p-4">
            <div className="grid gap-2 md:grid-cols-4">
              <select className="rounded-xl border border-slate-300 px-3 py-2 text-sm" value={plantFilter} onChange={(e) => { setPlantFilter(e.target.value); setPage(1); }}>
                {activePlants.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <input value={contractorFilter} onChange={(e) => { setContractorFilter(e.target.value); setPage(1); }} placeholder="Filter contractor" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              <select value={productionFilter} onChange={(e) => { setProductionFilter(e.target.value); setPage(1); }} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
                <option value="">All Production Links</option>
                {(productionsQuery.data ?? []).map((row) => (
                  <option key={row.id} value={row.id}>{new Date(row.productionDate).toLocaleDateString()} - {Number(row.quantityProduced).toLocaleString()}</option>
                ))}
              </select>
              <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search group/actor/notes" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <Kpi label="Entries" value={summary.rows.toLocaleString()} />
              <Kpi label="Total Workers" value={summary.workers.toLocaleString()} />
              <Kpi label="Total Wages" value={summary.wages.toLocaleString()} />
            </div>
          </div>

          {entriesQuery.isLoading ? (
            <div className="p-4">
              <TableSkeleton columns={8} rows={5} />
            </div>
          ) : entries.length === 0 ? (
            <div className="p-6">
              <EmptyState title="No Labour Entries" description="No labour entries found for selected filters." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-700">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Contractor</th>
                    <th className="px-4 py-3">Group</th>
                    <th className="px-4 py-3 text-right">Workers</th>
                    <th className="px-4 py-3">Plant</th>
                    <th className="px-4 py-3">Production</th>
                    <th className="px-4 py-3 text-right">Wage (INR)</th>
                    <th className="px-4 py-3">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {entries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-slate-900">{new Date(entry.workDate).toLocaleDateString()}</td>
                      <td className="px-4 py-3 text-slate-700">{entry.contractorName || "-"}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{entry.labourGroupName}</td>
                      <td className="px-4 py-3 text-right text-slate-900">{entry.workerCount}</td>
                      <td className="px-4 py-3 text-slate-700">{entry.plant?.name}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{entry.productionId ? entry.productionId.slice(0, 8) : "-"}</td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">{Number(entry.wageAmount).toLocaleString()}</td>
                      <td className="px-4 py-3 text-slate-500 text-xs">{entry.notes || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {entries.length > 0 ? (
            <div className="flex items-center justify-between border-t border-slate-200 p-4">
              <p className="text-sm text-slate-600">Page {page}</p>
              <div className="flex gap-2">
                <button disabled={page === 1} onClick={() => setPage((p) => p - 1)} className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50">Previous</button>
                <button disabled={!canGoNext} onClick={() => setPage((p) => p + 1)} className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50">Next</button>
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-bold text-slate-900">{value}</p>
    </div>
  );
}
