"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ShieldCheck,
  AlertTriangle,
  Settings2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  HelpCircle,
  Boxes,
  Save,
  Check,
  X,
  Building2,
  ArrowLeft
} from "lucide-react";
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
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Top Header & Navigation */}
      <div className="space-y-3">
        <div>
          <Link
            href="/dashboard/sales/new/material"
            className="group inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-slate-800 shadow-2xs transition-all hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 hover:shadow-xs"
          >
            <ArrowLeft className="h-4 w-4 text-slate-600 transition-transform group-hover:-translate-x-1 group-hover:text-slate-900" />
            <span>Back to Material Sale</span>
          </Link>
        </div>

        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Material Sale Settings & Valuation
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Configure sellability, set default customer rates, and confirm inventory cost baselines.
          </p>
        </div>
      </div>

      {/* Explainer / Concept Guidance Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50/90 via-indigo-50/40 to-slate-50 p-4 sm:p-5">
        <div className="flex items-start gap-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
            <HelpCircle className="h-5 w-5" />
          </div>
          <div className="space-y-1.5 text-xs sm:text-sm text-slate-700">
            <div className="font-semibold text-slate-900">Understanding Selling Rate vs. Inventory Cost</div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-blue-200/60 bg-white/80 p-2.5">
                <span className="font-semibold text-blue-900">Selling Rate (Customer Price):</span> The price charged to your buyers on the invoice. You can set a default rate here or override it during billing.
              </div>
              <div className="rounded-xl border border-indigo-200/60 bg-white/80 p-2.5">
                <span className="font-semibold text-indigo-900">Inventory Cost (Moving WAC):</span> Automatically calculated from raw material purchases and used strictly for inventory asset value, COGS, and profit margins.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Alert if No Plant Selected */}
      {!activePlantId ? (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertCircle className="h-5 w-5 text-amber-600 shrink-0" />
          <span>Please select an active plant in the sidebar to configure material settings.</span>
        </div>
      ) : null}

      {/* Loading Skeleton */}
      {materials.isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="h-6 w-40 rounded-lg bg-slate-200" />
                <div className="h-6 w-28 rounded-full bg-slate-200" />
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="h-12 rounded-xl bg-slate-100" />
                <div className="h-12 rounded-xl bg-slate-100" />
                <div className="h-12 rounded-xl bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* Error Alert */}
      {materials.error ? (
        <div className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="h-5 w-5 text-rose-600 shrink-0" />
          <span>Unable to load material sale settings. Please check your connection and try again.</span>
        </div>
      ) : null}

      {/* Material List */}
      <div className="space-y-4">
        {(materials.data ?? []).map((row) => (
          <MaterialSettingsCard key={row.materialId} row={row} plantId={activePlantId!} onSaved={refresh} />
        ))}

        {!materials.isLoading && (materials.data ?? []).length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <Boxes className="mx-auto h-10 w-10 text-slate-400" />
            <h3 className="mt-3 text-base font-semibold text-slate-800">No Raw Materials Found</h3>
            <p className="mt-1 text-sm text-slate-500">Add raw materials in Master Data or record material purchases first.</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

type ToastState = { type: "success" | "error"; text: string } | null;

function MaterialSettingsCard({
  row,
  plantId,
  onSaved
}: {
  row: SaleMaterialOption;
  plantId: string;
  onSaved: () => Promise<void>;
}) {
  const [isSellable, setIsSellable] = useState(row.isSellable);
  const [defaultSaleRate, setDefaultSaleRate] = useState(row.defaultSaleRate ?? "");
  const [baselineCost, setBaselineCost] = useState(row.averageUnitCost ?? "");
  const [baselineReason, setBaselineReason] = useState("");
  const [savingConfig, setSavingConfig] = useState(false);
  const [savingBaseline, setSavingBaseline] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);

  useEffect(() => {
    setIsSellable(row.isSellable);
    setDefaultSaleRate(row.defaultSaleRate ?? "");
    setBaselineCost(row.averageUnitCost ?? "");
  }, [row]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  const saveConfig = async () => {
    setSavingConfig(true);
    setToast(null);
    try {
      await salesApi.updateSaleMaterialConfig(row.materialId, {
        isSellable,
        defaultSaleRate: defaultSaleRate.trim() ? Number(defaultSaleRate) : null
      });
      setToast({ type: "success", text: `Sale settings for "${row.name}" updated successfully.` });
      await onSaved();
    } catch (err: any) {
      setToast({ type: "error", text: err?.userMessage ?? err?.message ?? "Could not save settings." });
    } finally {
      setSavingConfig(false);
    }
  };

  const saveBaseline = async () => {
    setToast(null);
    const unitCost = Number(baselineCost);
    if (!Number.isFinite(unitCost) || unitCost < 0) {
      return setToast({ type: "error", text: "Please enter a valid non-negative inventory unit cost." });
    }
    if (baselineReason.trim().length < 3) {
      return setToast({ type: "error", text: "Please enter a justification reason (min. 3 characters) for this valuation baseline." });
    }
    setSavingBaseline(true);
    try {
      await salesApi.setSaleMaterialValuationBaseline(row.materialId, {
        plantId,
        unitCost,
        reason: baselineReason.trim()
      });
      setBaselineReason("");
      setToast({ type: "success", text: `Cost baseline for "${row.name}" established at ₹${unitCost.toFixed(2)}.` });
      await onSaved();
    } catch (err: any) {
      setToast({ type: "error", text: err?.userMessage ?? err?.message ?? "Could not confirm valuation baseline." });
    } finally {
      setSavingBaseline(false);
    }
  };

  const isTrusted = Boolean(row.isTrusted);

  return (
    <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4.5 pl-6 shadow-sm hover:shadow-md transition-all space-y-4">
      {/* Left Accent Stripe matching Customer/Vendor card design */}
      <div
        className={`absolute left-0 top-0 bottom-0 w-1.5 ${
          isTrusted ? "bg-emerald-600" : "bg-amber-500"
        }`}
      />

      {/* Toast Feedback Notification */}
      {toast ? (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-all ${
            toast.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span>{toast.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="rounded-md p-1 text-slate-400 hover:text-slate-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {/* Card Header: Material Info & Status Badge */}
      <div className="flex flex-col gap-2.5 border-b border-slate-100 pb-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <Boxes className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 sm:text-lg">{row.name}</h3>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <span>Available Stock:</span>
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-bold text-slate-800">
                {row.currentQuantity ?? "0"} {row.unitCode}
              </span>
            </div>
          </div>
        </div>

        {/* Cost Status Pill */}
        <div className="shrink-0">
          {isTrusted ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 shadow-2xs">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span>Cost Confirmed & Trusted</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 shadow-2xs animate-pulse">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
              <span>Cost Confirmation Required</span>
            </span>
          )}
        </div>
      </div>

      {/* Sales Settings Form Controls */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
        {/* Toggle Card */}
        <label
          className={`flex cursor-pointer select-none items-center justify-between rounded-xl border p-3 transition-all ${
            isSellable
              ? "border-emerald-300 bg-emerald-50/40 shadow-2xs"
              : "border-slate-200 bg-slate-50/50 hover:bg-slate-50"
          }`}
        >
          <div className="pr-2">
            <div className="text-xs font-bold text-slate-800 sm:text-sm">Allow Direct Sale</div>
            <div className="text-[11px] text-slate-500 leading-tight">Remain usable in production recipes</div>
          </div>
          <input
            type="checkbox"
            checked={isSellable}
            onChange={(e) => setIsSellable(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
          />
        </label>

        {/* Default Sale Rate Input */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
            Default Selling Rate
          </label>
          <div className="mt-1 flex items-center overflow-hidden rounded-xl border border-slate-300 bg-white transition-all focus-within:border-slate-900 focus-within:ring-2 focus-within:ring-slate-900/10">
            <span className="flex items-center justify-center bg-slate-100 px-3 text-xs font-bold text-slate-600 border-r border-slate-200 self-stretch select-none">
              ₹
            </span>
            <input
              type="text"
              inputMode="decimal"
              value={defaultSaleRate}
              onChange={(e) => setDefaultSaleRate(e.target.value)}
              placeholder="e.g. 450.00"
              className="!min-h-0 !h-[38px] !w-full !rounded-none !border-0 !bg-transparent !px-3 !py-1.5 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:!ring-0 focus:!outline-none"
            />
            <span className="pr-3 text-xs font-semibold text-slate-400 whitespace-nowrap select-none">
              / {row.unitCode}
            </span>
          </div>
        </div>

        {/* Save Button */}
        <div>
          <button
            type="button"
            disabled={savingConfig}
            onClick={() => void saveConfig()}
            className="inline-flex h-[38px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-xs sm:text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {savingConfig ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>{savingConfig ? "Saving..." : "Save Settings"}</span>
          </button>
        </div>
      </div>

      {/* Internal Inventory Valuation Details */}
      <div className="mt-4 rounded-xl border border-slate-200/90 bg-slate-50/70 p-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <StatPill
            label="Current Average Cost"
            value={row.averageUnitCost ? `₹${Number(row.averageUnitCost).toFixed(4)} / ${row.unitCode}` : "Uncalculated"}
            highlight={Boolean(row.averageUnitCost)}
          />
          <StatPill
            label="Total Inventory Value"
            value={row.inventoryValue ? `₹${Number(row.inventoryValue).toLocaleString("en-IN", { minimumFractionDigits: 2 })}` : "Uncalculated"}
          />
          <StatPill
            label="Valuation Method"
            value={formatCostMethod(row.costMethod)}
          />
          <StatPill
            label="COGS Trust Status"
            value={isTrusted ? "Trusted for COGS" : "Needs Confirmation"}
            status={isTrusted ? "good" : "warn"}
          />
        </div>

        {/* Cost Baseline Confirmation Panel for Untrusted Stock */}
        {!isTrusted ? (
          <div className="mt-4 rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5 sm:p-4">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div className="space-y-1 text-xs text-amber-900">
                <span className="font-bold">Historical Cost Data Missing:</span>
                <p className="text-amber-800 leading-relaxed">
                  Legacy transactions do not contain verifiable unit rates. Establish an initial unit cost baseline once; subsequent purchases will automatically update the moving weighted average.
                </p>
              </div>
            </div>

            <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  Confirmed Unit Cost
                </label>
                <div className="mt-1 flex items-center overflow-hidden rounded-xl border border-amber-300 bg-white focus-within:border-amber-600 focus-within:ring-2 focus-within:ring-amber-500/20">
                  <span className="flex items-center justify-center bg-amber-100/70 px-3 text-xs font-bold text-amber-900 border-r border-amber-200 self-stretch select-none">
                    ₹
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={baselineCost}
                    onChange={(e) => setBaselineCost(e.target.value)}
                    placeholder="e.g. 280.00"
                    className="!min-h-0 !h-[36px] !w-full !rounded-none !border-0 !bg-transparent !px-3 !py-1.5 text-xs sm:text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:!ring-0 focus:!outline-none"
                  />
                  <span className="pr-3 text-[11px] font-bold text-amber-800 whitespace-nowrap select-none">
                    / {row.unitCode}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  Justification Reason / Physical Audit Note
                </label>
                <input
                  type="text"
                  value={baselineReason}
                  onChange={(e) => setBaselineReason(e.target.value)}
                  placeholder="e.g. Physical inventory valuation verified with owner on 27 Aug"
                  className="mt-1 !min-h-0 !h-[36px] !w-full rounded-xl border border-amber-300 bg-white !px-3 !py-1.5 text-xs sm:text-sm text-slate-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>

              <div>
                <button
                  type="button"
                  disabled={savingBaseline}
                  onClick={() => void saveBaseline()}
                  className="inline-flex h-[36px] w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  {savingBaseline ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                  <span>{savingBaseline ? "Confirming..." : "Confirm Cost Baseline"}</span>
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function formatCostMethod(method?: string | null) {
  if (!method) return "Legacy Uncalculated";
  if (method === "MOVING_AVERAGE") return "Moving Average";
  if (method === "MOVING_AVERAGE_RECONSTRUCTED") return "Moving Average (Reconstructed)";
  if (method === "HISTORICAL_SNAPSHOT") return "Historical Snapshot";
  return method.replace(/_/g, " ");
}

function StatPill({
  label,
  value,
  highlight = false,
  status
}: {
  label: string;
  value: string;
  highlight?: boolean;
  status?: "good" | "warn";
}) {
  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-3 shadow-2xs">
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</div>
      <div
        className={`mt-1 text-xs sm:text-sm font-bold leading-tight break-words ${
          status === "good"
            ? "text-emerald-700"
            : status === "warn"
            ? "text-amber-700"
            : highlight
            ? "text-slate-900"
            : "text-slate-800"
        }`}
      >
        {value}
      </div>
    </div>
  );
}
