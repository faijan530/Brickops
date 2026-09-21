"use client";

import { useMemo, useState } from "react";
import { Building2, CheckCircle2, Plus, ShieldCheck, UserRound, X } from "lucide-react";
import { useDashboardLayoutContext } from "@/components/dashboard/layout";
import { AddPlantDialog } from "@/modules/plant-management/components/AddPlantDialog";
import { PlantDetailsDialog } from "@/modules/plant-management/components/PlantDetailsDialog";
import { useStaffList } from "@/modules/staff/hooks";
import { useUpdatePlant } from "@/modules/plant-management/hooks";
import { PlantDto } from "@/types/api";
import { getErrorMessage } from "@/utils/error";

export default function PlantControlPage() {
  const { plants, roleName } = useDashboardLayoutContext();
  const canManage = roleName === "Owner";
  const staffQuery = useStaffList({ page: 1, pageSize: 100, status: "ACTIVE" }, canManage);
  const updatePlant = useUpdatePlant();
  const [selectedPlant, setSelectedPlant] = useState<PlantDto | null>(null);
  const [detailsPlant, setDetailsPlant] = useState<PlantDto | null>(null);
  const [responsibleUserId, setResponsibleUserId] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedPlantId, setSavedPlantId] = useState<string | null>(null);
  const [addPlantOpen, setAddPlantOpen] = useState(false);
  const [createdPlantName, setCreatedPlantName] = useState<string | null>(null);

  const staff = useMemo(() => staffQuery.data?.rows ?? [], [staffQuery.data?.rows]);
  const eligibleStaff = staff;

  const openAssignment = (plant: PlantDto) => {
    setSelectedPlant(plant);
    setResponsibleUserId(plant.responsibleUser?.id ?? "");
    setSaveError(null);
    setSavedPlantId(null);
  };

  const save = async () => {
    if (!selectedPlant) return;
    setSaveError(null);
    setSavedPlantId(null);
    try {
      await updatePlant.mutateAsync({
        plantId: selectedPlant.id,
        payload: { responsibleUserId: responsibleUserId || null }
      });
      setSavedPlantId(selectedPlant.id);
      setSelectedPlant(null);
    } catch (error) {
      setSaveError(getErrorMessage(error, "Unable to update plant responsibility."));
    }
  };

  if (!canManage) {
    return (
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-6 w-6 text-slate-500" />
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Plant responsibility is managed by the account Owner</h2>
            <p className="mt-1 text-sm text-slate-600">Your existing plant access and operational workflows are unchanged.</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Plant Control</h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Add operational plants and assign one primary responsible person to each. Responsibility automatically ensures plant access; previous staff access is never removed automatically.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{plants.length} plant{plants.length === 1 ? "" : "s"}</span>
            <button
              type="button"
              onClick={() => {
                setCreatedPlantName(null);
                setAddPlantOpen(true);
              }}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#E9500E] px-4 text-sm font-semibold text-white transition hover:bg-[#d7460c]"
            >
              <Plus className="h-4 w-4" /> Add Plant
            </button>
          </div>
        </div>
      </section>

      {createdPlantName ? (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4" /> {createdPlantName} created successfully. You can assign its responsible person below.
        </div>
      ) : null}

      {savedPlantId ? (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4" /> Responsibility updated successfully.
        </div>
      ) : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {plants.map((plant) => (
          <article key={plant.id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-[#C2410C]"><Building2 className="h-5 w-5" /></span>
                <div className="min-w-0">
                  <h3 className="truncate font-semibold text-slate-950">{plant.name}</h3>
                  <p className="truncate text-xs text-slate-500">{plant.district}, {plant.state}</p>
                </div>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${plant.status === "INACTIVE" ? "bg-slate-100 text-slate-600" : "bg-emerald-50 text-emerald-700"}`}>
                {plant.status ?? "ACTIVE"}
              </span>
            </div>

            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Primary Responsible</p>
              {plant.responsibleUser ? (
                <div className="mt-2 flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-600 shadow-sm"><UserRound className="h-4 w-4" /></span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{plant.responsibleUser.fullName}</p>
                    <p className="truncate text-xs text-slate-500">{plant.responsibleUser.role.name}</p>
                  </div>
                </div>
              ) : (
                <div className="mt-2">
                  <p className="text-sm font-semibold text-amber-700">Not assigned</p>
                  <p className="mt-0.5 text-xs text-slate-500">Assign someone so ownership is clear.</p>
                </div>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDetailsPlant(plant)}
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                {plant.isDefault ? "Default · Details" : "Manage Details"}
              </button>
              <button
                type="button"
                onClick={() => openAssignment(plant)}
                className="inline-flex min-h-10 items-center justify-center rounded-xl bg-slate-950 px-3 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                {plant.responsibleUser ? "Change Responsible" : "Assign Responsible"}
              </button>
            </div>
          </article>
        ))}
      </section>

      <PlantDetailsDialog plant={detailsPlant} onClose={() => setDetailsPlant(null)} />

      <AddPlantDialog
        open={addPlantOpen}
        onClose={() => setAddPlantOpen(false)}
        onCreated={(plantName) => setCreatedPlantName(plantName)}
      />

      {selectedPlant ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/35 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="assignment-title">
          <div className="w-full max-w-lg rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="assignment-title" className="text-lg font-semibold text-slate-950">Responsible person · {selectedPlant.name}</h3>
                <p className="mt-1 text-sm text-slate-600">Choose the person accountable for day-to-day plant operations.</p>
              </div>
              <button type="button" onClick={() => setSelectedPlant(null)} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100" aria-label="Close"><X className="h-5 w-5" /></button>
            </div>

            <label className="mt-5 block text-sm font-semibold text-slate-700">
              Primary Responsible
              <select
                value={responsibleUserId}
                onChange={(event) => setResponsibleUserId(event.target.value)}
                className="mt-2 block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                <option value="">Not assigned</option>
                {eligibleStaff.map((person) => <option key={person.id} value={person.id}>{person.fullName} · {person.role.name}</option>)}
              </select>
            </label>

            <div className="mt-4 rounded-2xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">
              If the selected person does not already have plant access, BrickOps grants it automatically. Changing responsibility does not remove the previous person&apos;s access or revoke sessions.
            </div>

            {saveError ? <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{saveError}</div> : null}

            <div className="mt-5 flex gap-3">
              <button type="button" onClick={() => setSelectedPlant(null)} className="min-h-11 flex-1 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700">Cancel</button>
              <button type="button" onClick={() => void save()} disabled={updatePlant.isPending || staffQuery.isLoading} className="min-h-11 flex-1 rounded-xl bg-[#E9500E] px-4 text-sm font-semibold text-white disabled:opacity-60">
                {updatePlant.isPending ? "Saving..." : "Confirm Assignment"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
