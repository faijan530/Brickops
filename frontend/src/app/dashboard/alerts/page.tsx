"use client";

import { useDashboardLayoutContext } from "@/components/dashboard/layout";
import { useAlerts, useResolveAlert } from "@/modules/alerts/hooks";

export default function AlertsPage() {
  const { activePlant } = useDashboardLayoutContext();
  const query = useAlerts({ plantId: activePlant?.id, unresolvedOnly: false, page: 1, pageSize: 100 });
  const resolveMutation = useResolveAlert();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-slate-900">Alerts</h1>
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="space-y-2">
          {(query.data?.rows ?? []).map((alert) => (
            <article key={alert.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-slate-900">{alert.message}</p>
                  <p className="text-xs text-slate-600">{alert.alertType} • {alert.plant?.name ?? "All plants"} • {new Date(alert.createdAt).toLocaleString()}</p>
                </div>
                {!alert.isResolved ? (
                  <button onClick={() => resolveMutation.mutate(alert.id)} className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700">Resolve</button>
                ) : (
                  <span className="text-xs font-semibold text-emerald-700">Resolved</span>
                )}
              </div>
            </article>
          ))}
          {!query.data?.rows?.length ? <p className="text-sm text-slate-600">No alerts found.</p> : null}
        </div>
      </section>
    </div>
  );
}

