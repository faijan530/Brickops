"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Save } from "lucide-react";
import Link from "next/link";
import { usePlants } from "@/modules/auth/hooks";
import { useBricks } from "@/modules/master-data/hooks";
import { productionApi } from "@/modules/production/api";
import { useProductionStore } from "@/modules/production/store";
import { getErrorMessage } from "@/utils/error";


const damageSchema = z.object({
  plantId: z.string().min(1, "Plant is required"),
  brickSizeId: z.string().min(1, "Brick size is required"),
  quantity: z.coerce.number().positive("Quantity must be positive"),
  reason: z.enum(["DRYING_DAMAGE", "RAIN_DAMAGE", "PRODUCTION_DEFECT", "TRANSPORT_DAMAGE", "OTHER"], { message: "Reason is required" }),
  notes: z.string().optional()
}).superRefine((value, ctx) => {
  if (value.reason === "OTHER" && !value.notes?.trim()) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["notes"], message: "Notes are required when reason is OTHER" });
  }
});

type DamageFormValues = z.infer<typeof damageSchema>;

export default function DamageEntryPage() {
  const router = useRouter();
  const plantsQuery = usePlants();
  const brickSizesQuery = useBricks();
  const [submitStatus, setSubmitStatus] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const queueDamage = useProductionStore((s) => s.queueDamage);
  const damageQueue = useProductionStore((s) => s.damageQueue);
  const syncHealth = useProductionStore((s) => s.syncHealth);
  const lastSyncAt = useProductionStore((s) => s.lastSyncAt);
  const isOffline = typeof navigator !== "undefined" && !navigator.onLine;

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors }
  } = useForm<DamageFormValues>({
    resolver: zodResolver(damageSchema)
  });

  const activePlants = plantsQuery.data ?? [];
  const selectedPlantId = watch("plantId");
  const activeBrickSizes = (brickSizesQuery.data ?? []).filter((b: any) => b.status === "ACTIVE");
  const queueCounts = useMemo(() => {
    const all = damageQueue;
    return {
      queued: all.filter((item) => item.meta.state === "pending").length,
      syncing: all.filter((item) => item.meta.state === "syncing").length,
      failed: all.filter((item) => item.meta.state === "failed").length,
      synced: all.filter((item) => item.meta.state === "synced").length
    };
  }, [damageQueue]);

  useEffect(() => {
    if (!activePlants.length) return;
    if (!selectedPlantId) {
      setValue("plantId", activePlants[0].id, { shouldDirty: false });
    }
  }, [activePlants, selectedPlantId, setValue]);

  const onSubmit = async (data: DamageFormValues) => {
    if (submitLockRef.current || isSubmitting) return;
    submitLockRef.current = true;
    setIsSubmitting(true);
    setSubmitStatus(null);
    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        queueDamage(data);
        setSubmitStatus({ type: "success", message: "Damage entry queued for sync." });
      } else {
        await productionApi.createDamageEntry({
          ...data,
          idempotencyKey: crypto.randomUUID()
        });
        setSubmitStatus({ type: "success", message: "Damage entry saved successfully." });
      }
      setTimeout(() => router.push("/dashboard/production"), 500);
    } catch (error) {
      setSubmitStatus({ type: "error", message: getErrorMessage(error, "Unable to save damage entry.") });
    } finally {
      setIsSubmitting(false);
      submitLockRef.current = false;
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 pb-20 md:pb-6">
      <header className="flex items-center gap-4">
        <Link href="/dashboard/production" className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Record Damaged Bricks</h1>
          <p className="text-sm text-slate-600">Deduct damaged bricks from finished stock.</p>
        </div>
      </header>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 rounded-2xl border border-rose-200 bg-white p-5 shadow-sm">
        {isOffline ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Offline mode enabled. Entries will be queued and replayed when connection is restored.
          </div>
        ) : null}
        {submitStatus ? (
          <div className={`rounded-xl px-3 py-2 text-sm ${submitStatus.type === "success" ? "border border-emerald-200 bg-emerald-50 text-emerald-800" : "border border-rose-200 bg-rose-50 text-rose-800"}`}>
            {submitStatus.message}
          </div>
        ) : null}
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 sm:grid-cols-4">
          <p>Queued: <span className="font-semibold">{queueCounts.queued}</span></p>
          <p>Syncing: <span className="font-semibold">{queueCounts.syncing}</span></p>
          <p>Failed: <span className="font-semibold">{queueCounts.failed}</span></p>
          <p>Synced: <span className="font-semibold">{queueCounts.synced}</span></p>
          <p className="col-span-2 sm:col-span-4">Sync health: <span className="font-semibold">{syncHealth}</span>{lastSyncAt ? ` • Last sync: ${new Date(lastSyncAt).toLocaleString()}` : ""}</p>
        </div>
        <div className="grid gap-4">
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Plant *</span>
            <select
              {...register("plantId")}
              className={`mt-1 block w-full rounded-lg border p-2 text-sm ${errors.plantId ? "border-red-500" : "border-slate-300"}`}
            >
              {activePlants.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            {errors.plantId && <p className="mt-1 text-xs text-red-500">{errors.plantId.message}</p>}
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">Brick Size *</span>
            <select
              {...register("brickSizeId")}
              className={`mt-1 block w-full rounded-lg border p-2 text-sm ${errors.brickSizeId ? "border-red-500" : "border-slate-300"}`}
            >
              <option value="">Select Brick Size</option>
              {activeBrickSizes.map((b) => (
                <option key={b.id} value={b.id}>{b.name} ({b.sizeLabel})</option>
              ))}
            </select>
            {errors.brickSizeId && <p className="mt-1 text-xs text-red-500">{errors.brickSizeId.message}</p>}
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">Quantity Damaged *</span>
            <input
              type="number"
              step="1"
              {...register("quantity")}
              className={`mt-1 block w-full rounded-lg border p-2 text-sm ${errors.quantity ? "border-red-500" : "border-slate-300"}`}
              placeholder="e.g. 50"
            />
            {errors.quantity && <p className="mt-1 text-xs text-red-500">{errors.quantity.message}</p>}
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">Reason *</span>
            <select
              {...register("reason")}
              className={`mt-1 block w-full rounded-lg border p-2 text-sm ${errors.reason ? "border-red-500" : "border-slate-300"}`}
            >
              <option value="">Select Reason</option>
              <option value="DRYING_DAMAGE">Broken During Drying</option>
              <option value="RAIN_DAMAGE">Rain Damage</option>
              <option value="PRODUCTION_DEFECT">Production Defect</option>
              <option value="TRANSPORT_DAMAGE">Transport Handling Damage</option>
              <option value="OTHER">Other</option>
            </select>
            {errors.reason && <p className="mt-1 text-xs text-red-500">{errors.reason.message}</p>}
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">Notes (Optional)</span>
            <textarea
              {...register("notes")}
              rows={2}
              className={`mt-1 block w-full rounded-lg border p-2 text-sm ${errors.notes ? "border-red-500" : "border-slate-300"}`}
              placeholder="Any additional information..."
            />
            {errors.notes && <p className="mt-1 text-xs text-red-500">{errors.notes.message}</p>}
          </label>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
          <Link href="/dashboard/production" className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
            Cancel
          </Link>
          <button disabled={isSubmitting} type="submit" className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60">
            <Save className="h-4 w-4" /> {isSubmitting ? "Saving..." : "Save Damage Entry"}
          </button>
        </div>
      </form>
    </div>
  );
}
