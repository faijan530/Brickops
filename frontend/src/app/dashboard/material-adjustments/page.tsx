"use client";

import { Fragment, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { EmptyState, ErrorState } from "@/components/feedback";
import { CardSkeleton, TableSkeleton } from "@/components/ui/loading";
import { usePlants } from "@/modules/auth/hooks";
import { useCreateAdjustment, useLedger } from "@/modules/inventory/hooks";
import { useInventoryStore } from "@/modules/inventory/store";
import { useMaterials } from "@/modules/master-data/hooks";
import { useMasterCacheStore } from "@/modules/master-data/store";
import { useAuthStore } from "@/store/auth.store";
import { getErrorMessage } from "@/utils/error";

type AdjustmentFormValues = {
  plantId: string;
  materialId: string;
  adjustmentType: "INCREMENT" | "DECREMENT";
  quantity: number;
  reason: string;
  notes?: string;
};

export default function MaterialAdjustmentsPage() {
  const [open, setOpen] = useState(false);
  const [openDetails, setOpenDetails] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState("");
  const [plantId, setPlantId] = useState("");
  const [materialId, setMaterialId] = useState("");
  const [typeFilter, setTypeFilter] = useState<"" | "INCREMENT" | "DECREMENT">("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [notice, setNotice] = useState<string | null>(null);

  const activePlantId = useAuthStore((s) => s.activePlantId);
  const createAdjustment = useCreateAdjustment();
  const enqueueAdjustment = useInventoryStore((s) => s.enqueueAdjustment);
  const queued = useInventoryStore((s) => s.adjustmentQueue);
  const cachedLedger = useInventoryStore((s) => s.cachedLedger);

  const plantsQuery = usePlants();
  const materialsQuery = useMaterials();
  const cache = useMasterCacheStore((s) => s.snapshot);
  const plants = plantsQuery.data ?? [];
  const materials = materialsQuery.data ?? cache?.materials ?? [];
  const ledgerQuery = useLedger({ plantId: plantId || undefined, materialId: materialId || undefined, ledgerType: "ADJUSTMENT", page, pageSize });
  const rows = useMemo(
    () => (ledgerQuery.data ?? (ledgerQuery.error ? cachedLedger.filter((r) => r.ledgerType === "ADJUSTMENT") : [])),
    [ledgerQuery.data, ledgerQuery.error, cachedLedger]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      const signed = Number(row.quantity);
      if (typeFilter === "INCREMENT" && !(signed > 0)) return false;
      if (typeFilter === "DECREMENT" && !(signed < 0)) return false;
      if (!q) return true;
      const notes = row.notes ?? "";
      const reason = notes.split(":")[0] ?? "";
      return [
        row.material?.name ?? "",
        row.plant?.name ?? "",
        row.createdByUser?.fullName ?? "",
        notes,
        reason,
        row.referenceId ?? ""
      ].some((item) => item.toLowerCase().includes(q));
    });
  }, [rows, search, typeFilter]);

  const canPrev = page > 1;
  const canNext = rows.length === pageSize;

  return (
    <div className="space-y-4 pb-16 md:pb-4">
      {notice ? <div className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-700">{notice}</div> : null}
      {queued.length > 0 ? <div className="rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-sm text-violet-800">{queued.length} adjustment(s) queued offline. Auto-sync runs on reconnect.</div> : null}
      {ledgerQuery.error ? <ErrorState message={getErrorMessage(ledgerQuery.error, "Unable to load adjustment history.")} /> : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Material Adjustments</h1>
        <button className="onboard-btn-primary" onClick={() => setOpen(true)} type="button">New Adjustment</button>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_190px_190px_170px]">
          <input placeholder="Search material, actor, reason..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <select value={plantId} onChange={(e) => { setPlantId(e.target.value); setPage(1); }}>
            <option value="">All Plants</option>
            {plants.map((plant) => <option key={plant.id} value={plant.id}>{plant.name}</option>)}
          </select>
          <select value={materialId} onChange={(e) => { setMaterialId(e.target.value); setPage(1); }}>
            <option value="">All Materials</option>
            {materials.map((material) => <option key={material.id} value={material.id}>{material.name}</option>)}
          </select>
          <select value={typeFilter} onChange={(e) => setTypeFilter((e.target.value as "" | "INCREMENT" | "DECREMENT"))}>
            <option value="">All Types</option>
            <option value="INCREMENT">Increment</option>
            <option value="DECREMENT">Decrement</option>
          </select>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {ledgerQuery.isLoading ? (
          <div className="p-4">
            <CardSkeleton />
            <div className="mt-3">
              <TableSkeleton rows={8} columns={10} />
            </div>
          </div>
        ) : null}

        {!ledgerQuery.isLoading && filteredRows.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No adjustment history found" description="Create an adjustment or relax filters to see operational history." />
          </div>
        ) : null}

        {!ledgerQuery.isLoading && filteredRows.length > 0 ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-700">
                  <tr>
                    <th className="px-3 py-3">Timestamp</th>
                    <th className="px-3 py-3">Plant</th>
                    <th className="px-3 py-3">Material</th>
                    <th className="px-3 py-3">Type</th>
                    <th className="px-3 py-3 text-right">Delta</th>
                    <th className="px-3 py-3 text-right">Before</th>
                    <th className="px-3 py-3 text-right">After</th>
                    <th className="px-3 py-3">Reason</th>
                    <th className="px-3 py-3">Actor</th>
                    <th className="px-3 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((row) => {
                    const qty = Number(row.quantity);
                    const after = Number(row.balanceAfter);
                    const before = after - qty;
                    const reason = (row.notes ?? "").split(":")[0] ?? "-";
                    const isDetailsOpen = Boolean(openDetails[row.id]);
                    return (
                      <Fragment key={row.id}>
                        <tr className="border-t border-slate-100">
                          <td className="px-3 py-3">{new Date(row.createdAt).toLocaleString()}</td>
                          <td className="px-3 py-3">{row.plant?.name ?? "-"}</td>
                          <td className="px-3 py-3">{row.material?.name ?? "-"}</td>
                          <td className="px-3 py-3">{qty >= 0 ? "INCREMENT" : "DECREMENT"}</td>
                          <td className={`px-3 py-3 text-right font-semibold ${qty >= 0 ? "text-emerald-600" : "text-rose-600"}`}>{qty >= 0 ? "+" : ""}{qty.toFixed(3)}</td>
                          <td className="px-3 py-3 text-right">{before.toFixed(3)}</td>
                          <td className="px-3 py-3 text-right">{after.toFixed(3)}</td>
                          <td className="px-3 py-3">{reason || "-"}</td>
                          <td className="px-3 py-3">{row.createdByUser?.fullName ?? "-"}</td>
                          <td className="px-3 py-3">
                            <button
                              className="rounded-md border border-slate-300 px-2 py-1 text-xs"
                              type="button"
                              onClick={() => setOpenDetails((prev) => ({ ...prev, [row.id]: !prev[row.id] }))}
                            >
                              {isDetailsOpen ? "Hide Details" : "Show Details"}
                            </button>
                          </td>
                        </tr>
                        {isDetailsOpen ? (
                          <tr className="border-t border-slate-100 bg-slate-50/70">
                            <td className="px-3 py-2 text-xs text-slate-600" colSpan={10}>
                              <span className="font-semibold text-slate-700">Reference:</span> {row.referenceId ?? "-"}
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="space-y-2 p-3 md:hidden">
              {filteredRows.map((row) => {
                const qty = Number(row.quantity);
                const after = Number(row.balanceAfter);
                const before = after - qty;
                const reason = (row.notes ?? "").split(":")[0] ?? "-";
                return (
                  <article key={row.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-sm font-semibold text-slate-900">{row.material?.name ?? "-"}</p>
                    <p className="text-xs text-slate-500">{row.plant?.name ?? "-"} • {new Date(row.createdAt).toLocaleString()}</p>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                      <p>Type: <span className="font-medium">{qty >= 0 ? "INCREMENT" : "DECREMENT"}</span></p>
                      <p>Delta: <span className={qty >= 0 ? "font-semibold text-emerald-600" : "font-semibold text-rose-600"}>{qty >= 0 ? "+" : ""}{qty.toFixed(3)}</span></p>
                      <p>Before: <span className="font-medium">{before.toFixed(3)}</span></p>
                      <p>After: <span className="font-medium">{after.toFixed(3)}</span></p>
                      <p className="col-span-2">Reason: <span className="font-medium">{reason || "-"}</span></p>
                      <p>Actor: <span className="font-medium">{row.createdByUser?.fullName ?? "-"}</span></p>
                    </div>
                    <div className="mt-2">
                      <button
                        className="rounded-md border border-slate-300 px-2 py-1 text-xs"
                        type="button"
                        onClick={() => setOpenDetails((prev) => ({ ...prev, [row.id]: !prev[row.id] }))}
                      >
                        {openDetails[row.id] ? "Hide Details" : "Show Details"}
                      </button>
                    </div>
                    {openDetails[row.id] ? (
                      <p className="mt-2 text-xs text-slate-600">
                        <span className="font-semibold text-slate-700">Reference:</span> {row.referenceId ?? "-"}
                      </p>
                    ) : null}
                  </article>
                );
              })}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 p-3">
              <div className="flex items-center gap-2">
                <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}>
                  {[10, 20, 50].map((size) => <option key={size} value={size}>{size} / page</option>)}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-50" disabled={!canPrev} onClick={() => setPage((p) => Math.max(1, p - 1))} type="button">Previous</button>
                <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-50" disabled={!canNext} onClick={() => setPage((p) => p + 1)} type="button">Next</button>
              </div>
            </div>
          </>
        ) : null}
      </section>

      <AdjustmentModal
        isOpen={open}
        onClose={() => setOpen(false)}
        defaultPlantId={activePlantId ?? plants[0]?.id ?? ""}
        materials={materials}
        plants={plants}
        onSubmit={createAdjustment.mutateAsync}
        isSaving={createAdjustment.isPending}
        enqueueAdjustment={enqueueAdjustment}
        onNotice={(msg) => setNotice(msg)}
      />
    </div>
  );
}

function AdjustmentModal(props: {
  isOpen: boolean;
  onClose: () => void;
  defaultPlantId: string;
  materials: Array<{ id: string; name: string }>;
  plants: Array<{ id: string; name: string }>;
  onSubmit: (payload: { plantId: string; materialId: string; adjustmentType: "INCREMENT" | "DECREMENT"; quantity: number; reason: string; notes?: string; idempotencyKey?: string }) => Promise<unknown>;
  isSaving: boolean;
  enqueueAdjustment: (payload: Record<string, unknown>) => string;
  onNotice: (message: string) => void;
}) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const form = useForm<AdjustmentFormValues>({
    defaultValues: {
      plantId: props.defaultPlantId,
      materialId: "",
      adjustmentType: "INCREMENT",
      quantity: 0,
      reason: "",
      notes: ""
    }
  });

  const submit = form.handleSubmit(async (values) => {
    setErrorMessage(null);
    const payload = {
      plantId: values.plantId,
      materialId: values.materialId,
      adjustmentType: values.adjustmentType,
      quantity: Number(values.quantity),
      reason: values.reason.trim(),
      notes: values.notes?.trim() || undefined,
      idempotencyKey: crypto.randomUUID()
    };
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      props.enqueueAdjustment(payload);
      props.onNotice("Offline detected. Adjustment queued for replay.");
      props.onClose();
      return;
    }
    try {
      await props.onSubmit(payload);
      props.onNotice("Adjustment created successfully.");
      props.onClose();
      form.reset({
        plantId: props.defaultPlantId,
        materialId: "",
        adjustmentType: "INCREMENT",
        quantity: 0,
        reason: "",
        notes: ""
      });
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to create material adjustment."));
    }
  });

  if (!props.isOpen) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/40 p-3 md:items-center">
      <form className="grid w-full max-w-2xl gap-2 rounded-2xl bg-white p-4 md:grid-cols-2" onSubmit={submit}>
        <h2 className="md:col-span-2 text-lg font-semibold text-slate-900">New Material Adjustment</h2>
        {errorMessage ? <div className="md:col-span-2"><ErrorState message={errorMessage} /></div> : null}
        <select {...form.register("plantId", { required: "Plant is required" })}>
          <option value="">Select Plant</option>
          {props.plants.map((plant) => <option key={plant.id} value={plant.id}>{plant.name}</option>)}
        </select>
        <select {...form.register("materialId", { required: "Material is required" })}>
          <option value="">Select Material</option>
          {props.materials.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <select {...form.register("adjustmentType", { required: true })}>
          <option value="INCREMENT">Increment</option>
          <option value="DECREMENT">Decrement</option>
        </select>
        <input type="number" step="0.001" placeholder="Quantity" {...form.register("quantity", { valueAsNumber: true, required: "Quantity is required", min: { value: 0.001, message: "Quantity should be greater than 0" } })} />
        <input className="md:col-span-2" placeholder="Reason (required)" {...form.register("reason", { required: "Reason is required", minLength: { value: 2, message: "Reason should be at least 2 characters" } })} />
        <textarea className="md:col-span-2" placeholder="Remarks / Notes" {...form.register("notes")} />
        <p className="md:col-span-2 text-xs text-rose-600">{form.formState.errors.plantId?.message || form.formState.errors.materialId?.message || form.formState.errors.quantity?.message || form.formState.errors.reason?.message || ""}</p>
        <div className="md:col-span-2 flex justify-end gap-2">
          <button className="onboard-btn-secondary" type="button" onClick={props.onClose}>Cancel</button>
          <button className="onboard-btn-primary" disabled={props.isSaving} type="submit">{props.isSaving ? "Saving..." : "Save Adjustment"}</button>
        </div>
      </form>
    </div>
  );
}
