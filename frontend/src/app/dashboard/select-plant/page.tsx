"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, CheckCircle2, Loader2 } from "lucide-react";
import { useDashboardLayoutContext } from "@/components/dashboard/layout/DashboardAppLayout";
import { setSessionActivePlant } from "@/modules/auth/api";
import { useAuthStore } from "@/store/auth.store";

export default function SelectPlantPage() {
  const router = useRouter();
  const { plants } = useDashboardLayoutContext();
  const setSessionPlantContext = useAuthStore((state) => state.setSessionPlantContext);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectablePlants = plants.filter((plant) => plant.status !== "INACTIVE");

  const choose = async (plantId: string) => {
    if (savingId) return;
    setSavingId(plantId);
    setError(null);
    try {
      const selected = await setSessionActivePlant(plantId);
      setSessionPlantContext(selected.activePlantId, false);
      router.replace("/dashboard");
    } catch {
      setError("This plant is no longer available. Refresh the list and choose another active plant.");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <section className="rounded-3xl border border-amber-200 bg-amber-50 p-5">
        <h2 className="text-lg font-bold text-amber-950">Choose an active plant to continue</h2>
        <p className="mt-1 text-sm leading-6 text-amber-900">
          Your previous plant is no longer available for this session. BrickOps will not switch you to another plant automatically.
        </p>
      </section>

      {error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
          {error}
        </div>
      ) : null}

      {selectablePlants.length === 0 ? (
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <Building2 className="mt-0.5 h-6 w-6 text-slate-400" />
            <div>
              <h3 className="font-bold text-slate-950">No active plant is available</h3>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                Ask the account Owner to reactivate a plant or restore your plant access before continuing operational work.
              </p>
            </div>
          </div>
        </section>
      ) : (
        <section className="grid gap-3 sm:grid-cols-2">
          {selectablePlants.map((plant) => (
            <button
              key={plant.id}
              type="button"
              onClick={() => void choose(plant.id)}
              disabled={Boolean(savingId)}
              className="group rounded-3xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50/40 disabled:opacity-60"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                  <Building2 className="h-5 w-5" />
                </span>
                {plant.isDefault ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Default
                  </span>
                ) : null}
              </div>
              <h3 className="mt-4 font-bold text-slate-950">{plant.name}</h3>
              <p className="mt-1 text-sm text-slate-600">{plant.district}, {plant.state}</p>
              <div className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white">
                {savingId === plant.id ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {savingId === plant.id ? "Selecting…" : "Use this plant"}
              </div>
            </button>
          ))}
        </section>
      )}
    </div>
  );
}
