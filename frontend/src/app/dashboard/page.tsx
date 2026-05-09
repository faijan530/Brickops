"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthGuard } from "@/components/auth/auth-guard";
import { DashboardShell } from "@/components/dashboard/layout/DashboardShell";
import {
  MastersShortcuts,
  OperationalStatus,
  QuickActions,
  RecentActivity,
  SetupProgress,
  WelcomeBanner
} from "@/components/dashboard/widgets";
import { PageSkeleton } from "@/components/ui/loading";
import { RetryState } from "@/components/feedback";
import { useLogout, useOnboardingStatus, usePlants, useTenantMe } from "@/modules/auth/hooks";
import { useAuthStore } from "@/store/auth.store";
import { getErrorMessage } from "@/utils/error";

export default function DashboardPage() {
  const { data: tenant, isLoading: tenantLoading, error: tenantError, refetch: refetchTenant } = useTenantMe();
  const { data: plants, isLoading: plantsLoading, error: plantsError, refetch: refetchPlants } = usePlants();
  const { data: onboardingStatus, isLoading: onboardingLoading, error: onboardingError, refetch: refetchOnboarding } = useOnboardingStatus();
  const logout = useLogout();
  const user = useAuthStore((state) => state.user);
  const onboarding = useAuthStore((state) => state.onboarding);
  const activePlantId = useAuthStore((state) => state.activePlantId);
  const setOnboarding = useAuthStore((state) => state.setOnboarding);
  const setActivePlantId = useAuthStore((state) => state.setActivePlantId);
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(useAuthStore.persist.hasHydrated());
    const unsubscribe = useAuthStore.persist.onFinishHydration(() => setHydrated(true));
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (onboardingStatus) {
      setOnboarding(onboardingStatus);
    }
  }, [onboardingStatus, setOnboarding]);

  const effectiveOnboarding = useMemo(() => onboardingStatus ?? onboarding, [onboardingStatus, onboarding]);

  useEffect(() => {
    if (!hydrated || onboardingLoading || !effectiveOnboarding) return;

    if (!effectiveOnboarding.plantSetupCompleted) {
      router.replace("/onboarding/plant");
      return;
    }
    if (!effectiveOnboarding.masterSetupCompleted) {
      router.replace("/onboarding/setup");
    }
  }, [effectiveOnboarding, hydrated, onboardingLoading, router]);

  const activePlant = useMemo(() => {
    if (!plants?.length) return null;
    return plants.find((plant) => plant.id === activePlantId) ?? plants.find((plant) => plant.isDefault) ?? plants[0];
  }, [plants, activePlantId]);

  useEffect(() => {
    if (activePlant && activePlantId !== activePlant.id) {
      setActivePlantId(activePlant.id);
    }
  }, [activePlant, activePlantId, setActivePlantId]);

  if (tenantLoading || plantsLoading || onboardingLoading || !user) {
    return (
      <AuthGuard>
        <PageSkeleton title="Loading dashboard workspace" />
      </AuthGuard>
    );
  }

  if (tenantError || plantsError || onboardingError) {
    return (
      <AuthGuard>
        <div className="p-4">
          <RetryState
            message={getErrorMessage(tenantError ?? plantsError ?? onboardingError, "Unable to load dashboard.")}
            onRetry={() => {
              void refetchTenant();
              void refetchPlants();
              void refetchOnboarding();
            }}
          />
        </div>
      </AuthGuard>
    );
  }

  return (
    <AuthGuard>
      <DashboardShell
        plants={plants ?? []}
        activePlant={activePlant}
        onSetActivePlant={setActivePlantId}
        userName={user.fullName}
        roleName={user.role?.name ?? "Owner"}
        onLogout={() => logout.mutate()}
        logoutPending={logout.isPending}
      >
        <div className="space-y-4">
          <WelcomeBanner plant={activePlant} roleName={user.role?.name ?? "Owner"} onboarding={effectiveOnboarding} />
          <QuickActions />

          <div className="grid gap-4 xl:grid-cols-2">
            <OperationalStatus plant={activePlant} roleName={user.role?.name ?? "Owner"} onboarding={effectiveOnboarding} />
            <SetupProgress
              onboarding={effectiveOnboarding}
              hasRole={Boolean(user.role?.name)}
              hasTenant={Boolean((tenant as { id?: string } | undefined)?.id)}
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
            <RecentActivity />
            <MastersShortcuts />
          </div>
        </div>
      </DashboardShell>
    </AuthGuard>
  );
}
