import { PlantDto } from "@/types/api";

export function PlantCard({ plant }: { plant: PlantDto | null }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-[0.06em] text-slate-500">Active Plant</p>
      <p className="mt-1 text-base font-semibold text-[#0F172A]">{plant?.name ?? "Not configured"}</p>
      <p className="mt-1 text-sm text-slate-600">{plant ? `${plant.district}, ${plant.state}` : "Configure your first plant to start operations."}</p>
    </div>
  );
}
