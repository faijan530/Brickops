"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, BellRing } from "lucide-react";
import { getNotificationPreferences, updateNotificationPreference, type NotificationPreference } from "@/services/api/notifications";

const LABELS: Record<string, string> = {
  OPERATIONS: "Operations",
  INVENTORY: "Inventory & stock",
  SALES: "Sales",
  FINANCE: "Payments & finance",
  PEOPLE: "Staff & access",
  SYSTEM: "Plan & system"
};

export default function NotificationSettingsPage() {
  const [rows, setRows] = useState<NotificationPreference[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      setRows(await getNotificationPreferences());
      setError(null);
    } catch {
      setError("Unable to load notification preferences.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const save = async (category: string, patch: Partial<NotificationPreference>) => {
    const previous = rows;
    setRows((current) => current.map((row) => row.category === category ? { ...row, ...patch } : row));
    setSaving(category);
    try {
      const updated = await updateNotificationPreference(category, patch);
      setRows((current) => current.map((row) => row.category === category ? updated : row));
      setError(null);
    } catch {
      setRows(previous);
      setError("Unable to save notification preference.");
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6">
      <div>
        <Link href="/dashboard/notifications" className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" /> Notification Center</Link>
        <div className="mt-4 flex items-start gap-3">
          <div className="rounded-xl bg-orange-50 p-2 text-[#C2410C]"><BellRing className="h-5 w-5" /></div>
          <div><h2 className="text-2xl font-bold text-slate-900">Notification preferences</h2><p className="mt-1 text-sm text-slate-600">Choose which persistent notifications should interrupt your attention. Routine confirmations remain as toasts.</p></div>
        </div>
      </div>

      {error ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="status">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="font-semibold underline">Retry</button>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {loading ? <div className="space-y-3 p-4">{[0,1,2].map((key) => <div key={key} className="h-20 animate-pulse rounded-xl bg-slate-100" />)}</div> : rows.map((row) => (
          <div key={row.category} className="border-b border-slate-100 p-4 last:border-b-0">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div><h3 className="font-semibold text-slate-900">{LABELS[row.category] ?? row.category}</h3><p className="mt-1 text-xs text-slate-500">Minimum priority: {row.minimumPriority.toLowerCase()}</p></div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={row.inAppEnabled} onChange={(event) => void save(row.category, { inAppEnabled: event.target.checked })} /> In-app</label>
                <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={row.pushEnabled} onChange={(event) => void save(row.category, { pushEnabled: event.target.checked })} /> Push</label>
                <select value={row.minimumPriority} onChange={(event) => void save(row.category, { minimumPriority: event.target.value as NotificationPreference["minimumPriority"] })} className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm text-slate-700">
                  <option value="LOW">All</option><option value="NORMAL">Normal+</option><option value="HIGH">High+</option><option value="URGENT">Urgent only</option>
                </select>
                {saving === row.category ? <span className="text-xs text-slate-400">Saving…</span> : null}
              </div>
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs leading-5 text-slate-500">Email and SMS are reserved as future delivery channels. Push preferences are stored now; actual device push delivery is activated only when the mobile push provider is configured.</p>
    </div>
  );
}
