"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { salesApi, type SaleMaterialOption } from "@/modules/sales/api";
import { useAuthStore } from "@/store/auth.store";

export default function MaterialSaleSettingsPage() {
  const activePlantId = useAuthStore((s) => s.activePlantId);
  const qc = useQueryClient();
  const queryKey = ["sales", "material-options", activePlantId ?? "none", "all"];
  const materials = useQuery({
    queryKey,
    queryFn: () => salesApi.getSaleMaterials(activePlantId!, true),
    enabled: Boolean(activePlantId),
    staleTime: 5_000
  });

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["sales", "material-options"] }),
      qc.invalidateQueries({ queryKey: ["inventory"] }),
      materials.refetch()
    ]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-3xl font-semibold text-slate-900">Material Sale Settings</h2>
          <p className="mt-1 text-sm text-slate-600">Choose which purchased materials may be sold and confirm a trustworthy inventory cost where legacy data cannot be reconstructed.</p>
        </div>
        <Link href="/dashboard/sales/new/material" className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700">Back to Material Sale</Link>
      </div>

      <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
        <strong>Selling rate and inventory cost are different.</strong> Selling rate is what you charge the customer. Average cost is maintained from purchases using moving weighted average and is used only for inventory value/COGS/margin.
      </div>

      {!activePlantId ? <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Select an active plant first.</div> : null}
      {materials.isLoading ? <div className="text-sm text-slate-500">Loading materials…</div> : null}
      {materials.error ? <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">Unable to load material sale settings.</div> : null}

      <div className="grid gap-4">
        {(materials.data ?? []).map((row) => <MaterialSettingsCard key={row.materialId} row={row} plantId={activePlantId!} onSaved={refresh} />)}
      </div>
    </div>
  );
}

function MaterialSettingsCard({ row, plantId, onSaved }: { row: SaleMaterialOption; plantId: string; onSaved: () => Promise<void> }) {
  const [isSellable, setIsSellable] = useState(row.isSellable);
  const [defaultSaleRate, setDefaultSaleRate] = useState(row.defaultSaleRate ?? "");
  const [baselineCost, setBaselineCost] = useState(row.averageUnitCost ?? "");
  const [baselineReason, setBaselineReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setIsSellable(row.isSellable);
    setDefaultSaleRate(row.defaultSaleRate ?? "");
    setBaselineCost(row.averageUnitCost ?? "");
  }, [row]);

  const saveConfig = async () => {
    setBusy(true); setMessage(null);
    try {
      await salesApi.updateSaleMaterialConfig(row.materialId, {
        isSellable,
        defaultSaleRate: defaultSaleRate.trim() ? Number(defaultSaleRate) : null
      });
      setMessage("Sale settings saved.");
      await onSaved();
    } catch (err: any) {
      setMessage(err?.userMessage ?? err?.message ?? "Could not save settings.");
    } finally { setBusy(false); }
  };

  const saveBaseline = async () => {
    setMessage(null);
    const unitCost = Number(baselineCost);
    if (!Number.isFinite(unitCost) || unitCost < 0) return setMessage("Enter a valid inventory unit cost.");
    if (baselineReason.trim().length < 3) return setMessage("Enter a reason for the valuation baseline.");
    setBusy(true);
    try {
      await salesApi.setSaleMaterialValuationBaseline(row.materialId, { plantId, unitCost, reason: baselineReason.trim() });
      setBaselineReason("");
      setMessage("Inventory cost baseline confirmed.");
      await onSaved();
    } catch (err: any) {
      setMessage(err?.userMessage ?? err?.message ?? "Could not confirm valuation baseline.");
    } finally { setBusy(false); }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">{row.name}</h3>
          <div className="mt-1 text-sm text-slate-500">Stock: {row.currentQuantity} {row.unitCode}</div>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${row.costStatus === "TRUSTED" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
          {row.costStatus === "TRUSTED" ? "Cost confirmed" : "Cost confirmation required"}
        </span>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <label className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm">
          <input type="checkbox" checked={isSellable} onChange={(e) => setIsSellable(e.target.checked)} />
          <span><strong>Allow direct sale</strong><br /><span className="text-xs text-slate-500">Material still remains usable in production.</span></span>
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium text-slate-700">Default Selling Rate / {row.unitCode}</span>
          <input inputMode="decimal" value={defaultSaleRate} onChange={(e) => setDefaultSaleRate(e.target.value)} placeholder="Optional" />
        </label>
        <div className="flex items-end"><button type="button" disabled={busy} onClick={() => void saveConfig()} className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Save Sale Settings</button></div>
      </div>

      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="grid gap-3 md:grid-cols-4">
          <Info label="Current Average Cost" value={row.averageUnitCost ? `₹${Number(row.averageUnitCost).toFixed(4)} / ${row.unitCode}` : "Unknown"} />
          <Info label="Inventory Value" value={row.inventoryValue ? `₹${Number(row.inventoryValue).toFixed(2)}` : "Unknown"} />
          <Info label="Cost Method" value={row.costMethod ?? "Legacy unknown"} />
          <Info label="Trust" value={row.isTrusted ? "Trusted for COGS" : "Needs owner confirmation"} />
        </div>

        {!row.isTrusted ? (
          <div className="mt-4 border-t border-slate-200 pt-4">
            <p className="mb-3 text-sm text-slate-700">Legacy movements do not contain enough cost data to safely pretend a value is exact. Confirm the current unit cost once; later purchases will maintain moving weighted average automatically.</p>
            <div className="grid gap-3 md:grid-cols-[1fr_2fr_auto]">
              <label className="space-y-1 text-sm"><span>Confirmed Unit Cost</span><input inputMode="decimal" value={baselineCost} onChange={(e) => setBaselineCost(e.target.value)} /></label>
              <label className="space-y-1 text-sm"><span>Reason</span><input value={baselineReason} onChange={(e) => setBaselineReason(e.target.value)} placeholder="e.g. Verified current stock value with owner on 27 Aug" /></label>
              <div className="flex items-end"><button type="button" disabled={busy} onClick={() => void saveBaseline()} className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Confirm Cost Baseline</button></div>
            </div>
          </div>
        ) : null}
      </div>

      {message ? <div className="mt-3 text-sm font-medium text-slate-700">{message}</div> : null}
    </section>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return <div><div className="text-xs uppercase tracking-wide text-slate-500">{label}</div><div className="mt-1 text-sm font-semibold text-slate-900">{value}</div></div>;
}
