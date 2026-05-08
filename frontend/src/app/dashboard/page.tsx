"use client";

import { AuthGuard } from "@/components/auth/auth-guard";
import { useCreatePlant, useLogout, usePlants, useTenantMe } from "@/modules/auth/hooks";
import { useAuthStore } from "@/store/auth.store";
import { useState } from "react";

export default function DashboardPage() {
  const { data: tenant } = useTenantMe();
  const { data: plants } = usePlants();
  const createPlant = useCreatePlant();
  const logout = useLogout();
  const user = useAuthStore((state) => state.user);
  const setActivePlantId = useAuthStore((state) => state.setActivePlantId);
  const [form, setForm] = useState({ name: "", address: "", state: "", district: "" });

  return (
    <AuthGuard>
      <main className="min-h-screen p-6">
        <div className="mx-auto max-w-4xl rounded-lg bg-white p-6 shadow">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-semibold">Dashboard</h1>
            <button className="bg-slate-200" onClick={() => logout.mutate()}>Logout</button>
          </div>
          <p className="mt-2 text-sm text-slate-600">Welcome {user?.fullName}. Tenant: {(tenant as { name?: string } | undefined)?.name}</p>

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

          <section className="mt-6">
            <h2 className="font-medium">Create Plant</h2>
            <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
              <input placeholder="Name" value={form.name} onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))} />
              <input placeholder="Address" value={form.address} onChange={(e) => setForm((s) => ({ ...s, address: e.target.value }))} />
              <input placeholder="State" value={form.state} onChange={(e) => setForm((s) => ({ ...s, state: e.target.value }))} />
              <input placeholder="District" value={form.district} onChange={(e) => setForm((s) => ({ ...s, district: e.target.value }))} />
              <button
                className="bg-brand-500 text-white md:col-span-2"
                onClick={() => createPlant.mutate(form)}
                disabled={createPlant.isPending}
              >
                {createPlant.isPending ? "Creating..." : "Create Plant"}
              </button>
            </div>
          </section>
        </div>
      </main>
    </AuthGuard>
  );
}