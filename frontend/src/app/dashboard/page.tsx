"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthGuard } from "@/components/auth/auth-guard";
import { ButtonLoader, PageSkeleton } from "@/components/ui/loading";
import { useLogout, useOnboardingStatus, usePlants, useTenantMe } from "@/modules/auth/hooks";
import { useAuthStore } from "@/store/auth.store";

export default function DashboardPage() {
  const { data: tenant, isLoading: tenantLoading } = useTenantMe();
  const { data: plants, isLoading: plantsLoading } = usePlants();
  const { data: onboardingStatus, isLoading: onboardingLoading } = useOnboardingStatus();
  const logout = useLogout();
  const user = useAuthStore((state) => state.user);
  const onboarding = useAuthStore((state) => state.onboarding);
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

  return (
    <AuthGuard>
      {tenantLoading || plantsLoading || onboardingLoading ? (
        <PageSkeleton title="Loading dashboard" />
      ) : (
      <main className="min-h-screen p-6">
        <div className="mx-auto max-w-4xl rounded-lg bg-white p-6 shadow">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-xl font-semibold">Dashboard</h1>
            <div className="flex items-center gap-2">
              <Link className="rounded bg-slate-900 px-3 py-2 text-xs text-white" href="/dashboard/masters">Open Masters</Link>
              <ButtonLoader className="bg-slate-200 text-slate-800" isLoading={logout.isPending} loadingText="Signing out..." onClick={() => logout.mutate()}>
                Logout
              </ButtonLoader>
            </div>
          </div>
          <p className="mt-2 text-sm text-slate-600">Welcome {user?.fullName}. Tenant: {(tenant as { businessName?: string } | undefined)?.businessName}</p>

          <section className="mt-6">
            <h2 className="font-medium">Plants</h2>
            <div className="mt-2 space-y-2">
              {plants?.map((plant) => (
                <div className="flex items-center justify-between rounded border p-3" key={plant.id}>
                  <div>
                    <p className="font-medium">{plant.name}</p>
                    <p className="text-sm text-slate-600">{plant.address}, {plant.district}, {plant.state}</p>
                  </div>
                  <button className="bg-brand-500 text-white" onClick={() => setActivePlantId(plant.id)}>Set Active</button>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
      )}
    </AuthGuard>
  );
}
