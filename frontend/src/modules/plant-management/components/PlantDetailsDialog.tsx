"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, MapPin, Star, X } from "lucide-react";
import { useSetDefaultPlant, useUpdatePlant } from "@/modules/plant-management/hooks";
import { PlantDto } from "@/types/api";
import { getErrorMessage } from "@/utils/error";

function parseCoordinate(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) throw new Error("Enter valid coordinates.");
  return parsed;
}

export function PlantDetailsDialog({
  plant,
  onClose
}: {
  plant: PlantDto | null;
  onClose: () => void;
}) {
  const updatePlant = useUpdatePlant();
  const setDefaultPlant = useSetDefaultPlant();
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [timezone, setTimezone] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setLatitude(plant?.latitude == null ? "" : String(plant.latitude));
    setLongitude(plant?.longitude == null ? "" : String(plant.longitude));
    setTimezone(plant?.timezone ?? "");
    setFeedback(null);
  }, [plant]);

  if (!plant) return null;

  const busy = updatePlant.isPending || setDefaultPlant.isPending;

  const saveMetadata = async () => {
    setFeedback(null);
    try {
      await updatePlant.mutateAsync({
        plantId: plant.id,
        payload: {
          latitude: parseCoordinate(latitude),
          longitude: parseCoordinate(longitude),
          timezone: timezone.trim() || null
        }
      });
      setFeedback("Plant details updated.");
    } catch (error) {
      setFeedback(getErrorMessage(error, "Unable to update plant details."));
    }
  };

  const makeDefault = async () => {
    if (plant.isDefault) return;
    setFeedback(null);
    try {
      await setDefaultPlant.mutateAsync(plant.id);
      setFeedback("Default plant updated.");
    } catch (error) {
      setFeedback(getErrorMessage(error, "Unable to set this plant as default."));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/35 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plant-details-title"
    >
      <button type="button" aria-label="Close plant details" className="absolute inset-0 cursor-default" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <MapPin className="h-5 w-5" />
            </span>
            <div>
              <h3 id="plant-details-title" className="text-lg font-semibold text-slate-950">Plant details</h3>
              <p className="mt-0.5 text-sm text-slate-600">{plant.name}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl bg-slate-50 p-4">
          <div>
            <p className="text-sm font-semibold text-slate-900">Default plant</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">Preferred safe starting plant for new sessions.</p>
          </div>
          {plant.isDefault ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4" /> Default
            </span>
          ) : (
            <button
              type="button"
              disabled={busy || plant.status === "INACTIVE"}
              onClick={() => void makeDefault()}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-slate-950 px-3 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Star className="h-4 w-4" /> Set default
            </button>
          )}
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="text-sm font-semibold text-slate-700">Latitude</span>
            <input
              value={latitude}
              onChange={(event) => setLatitude(event.target.value)}
              inputMode="decimal"
              placeholder="18.5204"
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-sm font-semibold text-slate-700">Longitude</span>
            <input
              value={longitude}
              onChange={(event) => setLongitude(event.target.value)}
              inputMode="decimal"
              placeholder="73.8567"
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            />
          </label>
          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-sm font-semibold text-slate-700">Timezone</span>
            <input
              value={timezone}
              onChange={(event) => setTimezone(event.target.value)}
              placeholder="Asia/Kolkata"
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            />
            <span className="block text-xs text-slate-500">Leave blank to inherit the tenant timezone.</span>
          </label>
        </div>

        {feedback ? (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">{feedback}</div>
        ) : null}

        <div className="mt-5 flex gap-3">
          <button type="button" onClick={onClose} className="min-h-11 flex-1 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700">
            Close
          </button>
          <button
            type="button"
            onClick={() => void saveMetadata()}
            disabled={busy}
            className="min-h-11 flex-1 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            {updatePlant.isPending ? "Saving..." : "Save details"}
          </button>
        </div>
      </div>
    </div>
  );
}
