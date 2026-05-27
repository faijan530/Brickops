"use client";

import {
  MastersShortcuts,
  OperationalStatus,
  QuickActions,
  RecentActivity,
  SetupProgress,
  WelcomeBanner
} from "@/components/dashboard/widgets";
import { useDashboardLayoutContext } from "@/components/dashboard/layout";
import { useTenantMe } from "@/modules/auth/hooks";
import { RetryState } from "@/components/feedback";
import { getErrorMessage } from "@/utils/error";
import { useDashboardAlerts, useDashboardSummary } from "@/modules/dashboard/hooks";

export default function DashboardPage() {
  const { data: tenant, error: tenantError, refetch: refetchTenant } = useTenantMe();
  const { onboarding, activePlant, roleName } = useDashboardLayoutContext();
  const summaryQuery = useDashboardSummary({ plantId: activePlant?.id });
  const alertsQuery = useDashboardAlerts({ plantId: activePlant?.id, unresolvedOnly: true });

  return (
    <div className="space-y-4">
      {tenantError ? (
        <RetryState message={getErrorMessage(tenantError, "Unable to load dashboard details.")} onRetry={() => void refetchTenant()} />
      ) : null}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <MetricCard title="Today's Production" value={`${Number(summaryQuery.data?.todayProduction.quantity ?? 0).toLocaleString()} pcs`} />
        <MetricCard title="Today's Sales" value={`Rs. ${Number(summaryQuery.data?.todaySales.amount ?? 0).toLocaleString()}`} />
        <MetricCard title="Customer Outstanding" value={`Rs. ${Number(summaryQuery.data?.customerOutstanding ?? 0).toLocaleString()}`} />
        <MetricCard title="Vendor Payable" value={`Rs. ${Number(summaryQuery.data?.vendorPayable ?? 0).toLocaleString()}`} />
        <MetricCard title="Expense Summary" value={`Rs. ${Number(summaryQuery.data?.expenseSummary.todayAmount ?? 0).toLocaleString()}`} />
        <MetricCard title="Low Stock Alerts" value={String(summaryQuery.data?.lowStockAlerts ?? 0)} />
      </section>
      {summaryQuery.isCachedFallback ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Offline mode: showing cached dashboard summary (last synced {summaryQuery.lastSummarySyncAt ? new Date(summaryQuery.lastSummarySyncAt).toLocaleString() : "unknown"}).
        </p>
      ) : null}
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="text-lg font-semibold text-slate-900">Operational Alerts</h2>
        <div className="mt-3 space-y-2">
          {(alertsQuery.data?.rows ?? []).slice(0, 6).map((alert) => (
            <div key={alert.id} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
              <p className="font-medium text-slate-900">{alert.message}</p>
              <p className="text-xs text-slate-600">{alert.alertType} • {alert.plant?.name ?? "All plants"} • {new Date(alert.createdAt).toLocaleString()}</p>
            </div>
          ))}
          {!alertsQuery.data?.rows?.length ? <p className="text-sm text-slate-600">No unresolved alerts.</p> : null}
        </div>
      </section>
      <WelcomeBanner plant={activePlant} roleName={roleName} onboarding={onboarding} />
      <QuickActions />

      <div className="grid gap-4 xl:grid-cols-2">
        <OperationalStatus plant={activePlant} roleName={roleName} onboarding={onboarding} />
        <SetupProgress
          onboarding={onboarding}
          hasRole={Boolean(roleName)}
          hasTenant={Boolean((tenant as { id?: string } | undefined)?.id)}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <RecentActivity />
        <MastersShortcuts />
      </div>
    </div>
  );
}

function MetricCard({ title, value }: { title: string; value: string }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{title}</p>
      <p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p>
    </article>
  );
}
