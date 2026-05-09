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

export default function DashboardPage() {
  const { data: tenant, error: tenantError, refetch: refetchTenant } = useTenantMe();
  const { onboarding, activePlant, roleName } = useDashboardLayoutContext();

  return (
    <div className="space-y-4">
      {tenantError ? (
        <RetryState message={getErrorMessage(tenantError, "Unable to load dashboard details.")} onRetry={() => void refetchTenant()} />
      ) : null}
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
