"use client";

import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AuthGuard } from "@/components/auth/auth-guard";
import { DashboardShell } from "@/components/dashboard/layout";
import { DashboardSkeleton } from "@/components/ui/loading";
import { useLogout, useOnboardingStatus, usePlants } from "@/modules/auth/hooks";
import { useInventoryOfflineSync } from "@/modules/inventory/hooks";
import { useAuthStore } from "@/store/auth.store";
import { PlantDto } from "@/types/api";

type DashboardLayoutContextValue = {
  userName: string;
  roleName: string;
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
  "/dashboard/action-items": { title: "Action Center", subtitle: "Review the business items that need attention." },
  "/dashboard/reports": { title: "Reports", subtitle: "Operational and financial reporting across your allowed plant scope." },
  "/dashboard/subscription": { title: "Subscription", subtitle: "Review your BrickOps plan, limits, features and access status." },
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
  useInventoryOfflineSync();
  const pathname = usePathname();
  const router = useRouter();
  const { data: plants, isLoading: plantsLoading } = usePlants();
  const { data: onboardingStatus, isLoading: onboardingLoading } = useOnboardingStatus();
  const logout = useLogout();

  const user = useAuthStore((state) => state.user);
  const authOnboarding = useAuthStore((state) => state.onboarding);
  const setOnboarding = useAuthStore((state) => state.setOnboarding);
  const activePlantId = useAuthStore((state) => state.activePlantId);
  const setActivePlantId = useAuthStore((state) => state.setActivePlantId);

  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(useAuthStore.persist.hasHydrated());
    const unsub = useAuthStore.persist.onFinishHydration(() => setHydrated(true));
    return unsub;
  }, []);

  useEffect(() => {
    if (onboardingStatus) setOnboarding(onboardingStatus);
  }, [onboardingStatus, setOnboarding]);

  const onboarding = useMemo(() => onboardingStatus ?? authOnboarding ?? null, [onboardingStatus, authOnboarding]);

  useEffect(() => {
    if (!hydrated || onboardingLoading || !onboarding) return;
    if (!onboarding.plantSetupCompleted) {
      router.replace("/onboarding/plant");
      return;
    }
    if (!onboarding.masterSetupCompleted) {
      router.replace("/onboarding/setup");
    }
  }, [hydrated, onboardingLoading, onboarding, router]);

  const activePlant = useMemo(() => {
    if (!plants?.length) return null;
    return plants.find((plant) => plant.id === activePlantId) ?? plants.find((plant) => plant.isDefault) ?? plants[0];
  }, [plants, activePlantId]);

  useEffect(() => {
    if (activePlant && activePlantId !== activePlant.id) {
      setActivePlantId(activePlant.id);
    }
  }, [activePlant, activePlantId, setActivePlantId]);

  useEffect(() => {
    if (hydrated && !user) {
      router.replace("/login");
    }
  }, [hydrated, user, router]);

  if (!hydrated || plantsLoading || onboardingLoading || !user) {
    return <DashboardSkeleton title="Preparing dashboard workspace..." />;
  }

  const header = titleMap[pathname] ?? { title: "Dashboard", subtitle: "Operational workspace" };

  return (
    <AuthGuard>
      <DashboardLayoutContext.Provider
        value={{
          userName: user.fullName,
          roleName: user.role?.name ?? "Owner",
          activePlant,
          onboarding
        }}
      >
        <DashboardShell
          title={header.title}
          subtitle={header.subtitle}
          plants={plants ?? []}
          activePlant={activePlant}
          onSetActivePlant={setActivePlantId}
          userName={user.fullName}
          roleName={user.role?.name ?? "Owner"}
          onLogout={() => logout.mutate()}
          logoutPending={logout.isPending}
        >
          {children}
        </DashboardShell>
      </DashboardLayoutContext.Provider>
    </AuthGuard>
  );
}
