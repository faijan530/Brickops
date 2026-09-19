"use client";

import Link from "next/link";
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AuthGuard } from "@/components/auth/auth-guard";
import { DashboardShell } from "@/components/dashboard/layout";
import { DashboardSkeleton } from "@/components/ui/loading";
import { useLogout, useOnboardingStatus, usePlants } from "@/modules/auth/hooks";
import { setSessionActivePlant } from "@/modules/auth/api";
import { useInventoryOfflineSync } from "@/modules/inventory/hooks";
import { getMySubscription } from "@/modules/subscription/api";
import { useAuthStore } from "@/store/auth.store";
import { PlantDto } from "@/types/api";

type DashboardLayoutContextValue = {
  userName: string;
  roleName: string;
  plants: PlantDto[];
  activePlant: PlantDto | null;
  onboarding: {
    plantSetupCompleted: boolean;
    masterSetupCompleted: boolean;
    completed: boolean;
    nextStep: "PLANT_SETUP" | "MASTER_SETUP" | "COMPLETED";
  } | null;
};

const DashboardLayoutContext = createContext<DashboardLayoutContextValue | null>(null);

const titleMap: Record<string, { title: string; subtitle: string }> = {
  "/dashboard": { title: "Dashboard", subtitle: "Welcome to your operational workspace" },
  "/dashboard/activity": { title: "Activity Center", subtitle: "See meaningful business activity across the plants you can access." },
  "/dashboard/plants": { title: "Plant Control", subtitle: "Manage plant responsibility and monitor ownership across your operations." },
  "/dashboard/select-plant": { title: "Select Plant", subtitle: "Choose the active plant to continue working safely." },
  "/dashboard/business-profile": { title: "Business Profile", subtitle: "Manage tenant identity, contact details, locale, timezone and logo." },
  "/dashboard/sessions": { title: "Sessions & Devices", subtitle: "Review and revoke signed-in BrickOps sessions." },
  "/dashboard/action-items": { title: "Action Center", subtitle: "Review the business items that need attention." },
  "/dashboard/reports": { title: "Reports", subtitle: "Operational and financial reporting across your allowed plant scope." },
  "/dashboard/subscription": { title: "Subscription", subtitle: "Review your BrickOps plan, limits, trial and access status." },
  "/dashboard/subscription/access-ended": { title: "Subscription", subtitle: "Your account owner needs to restore BrickOps access." },
  "/dashboard/customers": { title: "Customers", subtitle: "Manage buyers, billing details and outstanding records." },
  "/dashboard/vendors": { title: "Vendors", subtitle: "Manage supplier records, contacts and GST details." },
  "/dashboard/masters": { title: "Configuration & Masters", subtitle: "Manage foundational system settings and operational defaults." },
  "/dashboard/material-purchases": { title: "Material Purchases", subtitle: "Track and manage raw material purchases" }
};

export function useDashboardLayoutContext() {
  const value = useContext(DashboardLayoutContext);
  if (!value) throw new Error("useDashboardLayoutContext must be used inside DashboardAppLayout");
  return value;
}

export function DashboardAppLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const logout = useLogout();

  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const authOnboarding = useAuthStore((state) => state.onboarding);
  const setOnboarding = useAuthStore((state) => state.setOnboarding);
  const activePlantId = useAuthStore((state) => state.activePlantId);
  const plantReselectionRequired = useAuthStore((state) => state.plantReselectionRequired);
  const setSessionPlantContext = useAuthStore((state) => state.setSessionPlantContext);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(useAuthStore.persist.hasHydrated());
    const unsub = useAuthStore.persist.onFinishHydration(() => setHydrated(true));
    return unsub;
  }, []);

  const subscriptionQuery = useQuery({
    queryKey: ["subscription", "me"],
    queryFn: getMySubscription,
    enabled: Boolean(accessToken),
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    retry: 1
  });
  const effectiveStatus = subscriptionQuery.data?.effectiveStatus ?? null;
  const operationalAccess = effectiveStatus ? ["TRIAL", "ACTIVE", "GRACE"].includes(effectiveStatus) : false;
  const isOwner = user?.role?.name === "Owner";
  const recoveryPath = isOwner ? "/dashboard/subscription" : "/dashboard/subscription/access-ended";

  // Normal tenant APIs are intentionally not called until the billing state is
  // known to be operational. This prevents expired trials from briefly firing
  // plant/onboarding/offline-sync traffic before the billing wall is rendered.
  const { data: plants, isLoading: plantsLoading } = usePlants(operationalAccess);
  const { data: onboardingStatus, isLoading: onboardingLoading } = useOnboardingStatus(
    operationalAccess && !plantReselectionRequired
  );
  useInventoryOfflineSync(operationalAccess && !plantReselectionRequired);

  useEffect(() => {
    if (onboardingStatus) setOnboarding(onboardingStatus);
  }, [onboardingStatus, setOnboarding]);

  const onboarding = useMemo(() => onboardingStatus ?? authOnboarding ?? null, [onboardingStatus, authOnboarding]);

  useEffect(() => {
    if (!hydrated || !user || subscriptionQuery.isLoading || !subscriptionQuery.data) return;
    if (!operationalAccess && pathname !== recoveryPath) router.replace(recoveryPath);
  }, [hydrated, user, subscriptionQuery.isLoading, subscriptionQuery.data, operationalAccess, pathname, recoveryPath, router]);

  useEffect(() => {
    if (!hydrated || !operationalAccess || plantReselectionRequired || onboardingLoading || !onboarding) return;
    if (!onboarding.plantSetupCompleted) {
      router.replace("/onboarding/plant");
      return;
    }
    if (!onboarding.masterSetupCompleted) router.replace("/onboarding/setup");
  }, [hydrated, operationalAccess, plantReselectionRequired, onboardingLoading, onboarding, router]);

  const activePlant = useMemo(() => {
    if (plantReselectionRequired || !plants?.length) return null;
    const activePlants = plants.filter((plant) => plant.status !== "INACTIVE");
    if (!activePlants.length) return null;
    return activePlants.find((plant) => plant.id === activePlantId)
      ?? activePlants.find((plant) => plant.isDefault)
      ?? activePlants[0];
  }, [plants, activePlantId, plantReselectionRequired]);

  const selectActivePlant = async (plantId: string) => {
    const selected = await setSessionActivePlant(plantId);
    setSessionPlantContext(selected.activePlantId, false);
  };

  useEffect(() => {
    if (plantReselectionRequired || !activePlant || activePlantId === activePlant.id) return;
    void selectActivePlant(activePlant.id).catch(() => undefined);
    // Fresh/no-context sessions may initialize deterministically to their
    // accessible default/first active plant. Forced reselection never enters
    // this branch and always requires an explicit user choice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePlant?.id, activePlantId, plantReselectionRequired]);

  useEffect(() => {
    if (!hydrated || !operationalAccess || !plantReselectionRequired) return;
    if (pathname !== "/dashboard/select-plant") router.replace("/dashboard/select-plant");
  }, [hydrated, operationalAccess, plantReselectionRequired, pathname, router]);

  useEffect(() => {
    if (hydrated && !user) router.replace("/login");
  }, [hydrated, user, router]);

  if (!hydrated || !user || subscriptionQuery.isLoading || (operationalAccess && (plantsLoading || onboardingLoading))) {
    return <DashboardSkeleton title="Preparing dashboard workspace..." />;
  }

  if (subscriptionQuery.isError || !subscriptionQuery.data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-sm">
          <h1 className="text-xl font-bold text-slate-950">Unable to verify subscription access</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">BrickOps did not open operational data because the current subscription state could not be verified.</p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <button type="button" onClick={() => void subscriptionQuery.refetch()} className="min-h-11 rounded-2xl bg-[#E9500E] px-5 text-sm font-semibold text-white">Retry</button>
            <button type="button" onClick={() => logout.mutate()} className="min-h-11 rounded-2xl border border-slate-300 px-5 text-sm font-semibold text-slate-700">Logout</button>
          </div>
        </div>
      </div>
    );
  }

  if (!operationalAccess && pathname !== recoveryPath) {
    return <DashboardSkeleton title="Opening subscription access…" />;
  }

  const header = titleMap[pathname] ?? { title: "Dashboard", subtitle: "Operational workspace" };
  const subscription = subscriptionQuery.data;
  const trialRemainingDays = subscription.effectiveStatus === "TRIAL" && subscription.trialEndsAt
    ? Math.max(0, Math.ceil((new Date(subscription.trialEndsAt).getTime() - Date.now()) / 86_400_000))
    : null;
  const isHistoricalFreeTransition = subscription.plan.code === "FREE" && subscription.effectiveStatus === "TRIAL";

  return (
    <AuthGuard>
      <DashboardLayoutContext.Provider
        value={{
          userName: user.fullName,
          roleName: user.role?.name ?? "Owner",
          plants: plants ?? [],
          activePlant,
          onboarding
        }}
      >
        <DashboardShell
          title={header.title}
          subtitle={header.subtitle}
          plants={plants ?? []}
          activePlant={activePlant}
          onSetActivePlant={(plantId) => { void selectActivePlant(plantId); }}
          userName={user.fullName}
          roleName={user.role?.name ?? "Owner"}
          onLogout={() => logout.mutate()}
          logoutPending={logout.isPending}
        >
          {subscription.effectiveStatus === "TRIAL" && pathname !== "/dashboard/subscription" ? (
            <div className={`mb-5 flex flex-col justify-between gap-3 rounded-2xl border px-4 py-3 text-sm sm:flex-row sm:items-center ${trialRemainingDays !== null && trialRemainingDays <= 3 ? "border-amber-300 bg-amber-50 text-amber-950" : "border-emerald-200 bg-emerald-50 text-emerald-950"}`}>
              <div>
                <p className="font-bold">
                  {isHistoricalFreeTransition ? "10-Day Transition Access" : `${subscription.plan.name} trial`} · {trialRemainingDays === 0 ? "ends today" : `${trialRemainingDays ?? "—"} day${trialRemainingDays === 1 ? "" : "s"} remaining`}
                </p>
                <p className="mt-0.5 text-xs opacity-80">
                  {isHistoricalFreeTransition
                    ? `Temporary access ends ${formatTrialEnd(subscription.trialEndsAt)}. Your existing data stays safe; choose a paid plan to continue without interruption.`
                    : `Trial ends ${formatTrialEnd(subscription.trialEndsAt)}. Your stored trial window does not reset when plans are viewed or changed.`}
                </p>
              </div>
              {isOwner ? <Link href="/dashboard/subscription" className="inline-flex min-h-10 items-center justify-center rounded-xl bg-slate-950 px-4 text-xs font-bold text-white">Choose Paid Plan</Link> : <span className="text-xs font-semibold">Account Owner can choose a paid plan</span>}
            </div>
          ) : null}
          {children}
        </DashboardShell>
      </DashboardLayoutContext.Provider>
    </AuthGuard>
  );
}

function formatTrialEnd(value: string | null) {
  if (!value) return "at the configured end time";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "at the configured end time" : date.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
