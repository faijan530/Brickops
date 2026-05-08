"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AuthGuard } from "@/components/auth/auth-guard";
import { useLogout, usePlants, useTenantMe } from "@/modules/auth/hooks";
import { useAuthStore } from "@/store/auth.store";

export default function DashboardPage() {
  const { data: tenant } = useTenantMe();
  const { data: plants } = usePlants();
  const logout = useLogout();
  const user = useAuthStore((state) => state.user);
  const onboarding = useAuthStore((state) => state.onboarding);
  const setActivePlantId = useAuthStore((state) => state.setActivePlantId);
  const router = useRouter();

  useEffect(() => {
    if (!onboarding?.plantSetupCompleted) {
      router.replace("/onboarding/plant");
      return;
    }

    if (!onboarding.masterSetupCompleted) {
      router.replace("/onboarding/setup");
    }
  }, [onboarding, router]);

  return (
    <AuthGuard>
      <main className="min-h-screen p-6">
        <div className="mx-auto max-w-4xl rounded-lg bg-white p-6 shadow">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-semibold">Dashboard</h1>
            <button className="bg-slate-200" onClick={() => logout.mutate()}>Logout</button>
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
    </AuthGuard>
  );
}