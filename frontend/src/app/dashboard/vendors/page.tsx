"use client";

import { FormEvent, useMemo, useState } from "react";
import axios from "axios";
import { AuthGuard } from "@/components/auth/auth-guard";
import { DashboardShell } from "@/components/dashboard/layout";
import { EmptyState } from "@/components/dashboard/widgets/EmptyState";
import { ButtonLoader, PageSkeleton } from "@/components/ui/loading";
import { useLogout, useOnboardingStatus, usePlants } from "@/modules/auth/hooks";
import { useCreateVendor, useDeleteVendor, useVendors } from "@/modules/master-data/hooks";
import { useAuthStore } from "@/store/auth.store";

type FilterTab = "ALL" | "ACTIVE" | "INACTIVE";

export default function VendorsPage() {
  const { data: plants, isLoading: plantsLoading } = usePlants();
  const { isLoading: onboardingLoading } = useOnboardingStatus();
  const { data: vendors, isLoading: vendorsLoading } = useVendors();
  const logout = useLogout();
  const createVendor = useCreateVendor();
  const deleteVendor = useDeleteVendor();
  const user = useAuthStore((s) => s.user);
  const activePlantId = useAuthStore((s) => s.activePlantId);
  const setActivePlantId = useAuthStore((s) => s.setActivePlantId);

  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<FilterTab>("ALL");
  const [openForm, setOpenForm] = useState(false);
  const [form, setForm] = useState({ name: "", mobile: "", gstin: "", address: "" });
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ mobile?: string; gstin?: string }>({});

  const activePlant = useMemo(() => {
    if (!plants?.length) return null;
    return plants.find((plant) => plant.id === activePlantId) ?? plants.find((plant) => plant.isDefault) ?? plants[0];
  }, [plants, activePlantId]);

  const filtered = useMemo(() => {
    const source = vendors ?? [];
    return source
      .filter((row) => (tab === "ALL" ? true : row.status === tab))
      .filter((row) => `${row.name} ${row.mobile ?? ""} ${row.gstin ?? ""} ${row.address ?? ""}`.toLowerCase().includes(search.toLowerCase()));
  }, [vendors, search, tab]);

  const stats = useMemo(() => {
    const rows = vendors ?? [];
    const active = rows.filter((row) => row.status === "ACTIVE").length;
    const thisMonth = rows.filter((row) => new Date(row.createdAt).getMonth() === new Date().getMonth() && new Date(row.createdAt).getFullYear() === new Date().getFullYear()).length;
    return {
      total: rows.length,
      active,
      inactive: rows.length - active,
      thisMonth
    };
  }, [vendors]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    try {
      await createVendor.mutateAsync({
        name: form.name,
        mobile: form.mobile || undefined,
        gstin: form.gstin || undefined,
        address: form.address || undefined
      });
      setForm({ name: "", mobile: "", gstin: "", address: "" });
      setOpenForm(false);
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const payload = error.response?.data as { message?: string; errorCode?: string } | undefined;
        const code = payload?.errorCode;
        const message = payload?.message ?? "Unable to add vendor. Please try again.";
        if (code === "VENDOR_DUPLICATE_MOBILE") {
          setFieldErrors({ mobile: "Mobile number already exists for this tenant." });
          setFormError("Mobile number already exists. Please use a different number.");
          return;
        }
        if (code === "VENDOR_DUPLICATE_GSTIN") {
          setFieldErrors({ gstin: "GSTIN already exists for this tenant." });
          setFormError("GSTIN already exists. Please check and try again.");
          return;
        }
        setFormError(message);
        return;
      }
      setFormError("Unable to add vendor. Please try again.");
    }
  };

  if (plantsLoading || onboardingLoading || vendorsLoading || !user) {
    return <PageSkeleton title="Loading vendors workspace" />;
  }

  return (
    <AuthGuard>
      <DashboardShell
        title="Vendors"
        subtitle="Manage supplier records, contacts and GST details."
        plants={plants ?? []}
        activePlant={activePlant}
        onSetActivePlant={setActivePlantId}
        userName={user.fullName}
        roleName={user.role?.name ?? "Owner"}
        onLogout={() => logout.mutate()}
        logoutPending={logout.isPending}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-4xl font-semibold tracking-tight text-[#0F172A]">Vendors</h2>
              <p className="text-sm text-slate-600">Manage supplier records, contacts and GST details.</p>
            </div>
            <button className="onboard-btn-primary px-5" onClick={() => { setOpenForm(true); setFormError(null); setFieldErrors({}); }} type="button">+ Add Vendor</button>
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total Vendors" value={String(stats.total)} note="All time" />
            <StatCard label="Active Vendors" value={String(stats.active)} note="Currently active" />
            <StatCard label="Inactive" value={String(stats.inactive)} note="Need follow-up" />
            <StatCard label="New This Month" value={String(stats.thisMonth)} note="Joined this month" />
          </div>

          <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 text-sm font-semibold">
                    {(["ALL", "ACTIVE", "INACTIVE"] as const).map((item) => (
                      <button
                        key={item}
                        type="button"
                        className={`rounded-lg px-3 py-1.5 ${tab === item ? "bg-orange-50 text-[#C2410C]" : "text-slate-600 hover:bg-slate-50"}`}
                        onClick={() => setTab(item)}
                      >
                        {item === "ALL" ? "All Vendors" : item[0] + item.slice(1).toLowerCase()}
                      </button>
                    ))}
                  </div>
                  <input className="max-w-xs" placeholder="Search vendors..." value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
              </div>

              <div className="grid grid-cols-[2fr_1.2fr_1.4fr_2fr_0.8fr_auto] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
                <span>Vendor Name</span><span>Mobile</span><span>GSTIN</span><span>Address</span><span>Status</span><span>Actions</span>
              </div>

              {filtered.length ? filtered.map((row) => (
                <div key={row.id} className="grid grid-cols-[2fr_1.2fr_1.4fr_2fr_0.8fr_auto] gap-2 border-b border-slate-100 px-4 py-3 text-sm">
                  <span className="font-semibold text-slate-800">{row.name}</span>
                  <span>{row.mobile ?? "-"}</span>
                  <span>{row.gstin ?? "-"}</span>
                  <span className="truncate">{row.address ?? "-"}</span>
                  <span className={`inline-flex h-7 items-center rounded-full px-2 text-xs font-semibold ${row.status === "ACTIVE" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{row.status === "ACTIVE" ? "Active" : "Inactive"}</span>
                  <button className="rounded-lg border border-slate-300 px-2 py-1 text-xs" onClick={() => deleteVendor.mutate(row.id)}>Disable</button>
                </div>
              )) : (
                <div className="p-4">
                  <EmptyState title="No vendors found" description="Add your first vendor to get started." />
                </div>
              )}
            </section>

            <aside className="rounded-2xl border border-slate-200 bg-white p-4">
              <h3 className="text-xl font-semibold text-[#0F172A]">Why manage vendors?</h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-700">
                <li>Track supplier details and contacts</li>
                <li>Keep GST and compliance records ready</li>
                <li>Improve procurement visibility</li>
                <li>Build reliable supplier history</li>
              </ul>
              <div className="mt-4 border-t border-slate-200 pt-4">
                <p className="text-sm font-semibold text-[#0F172A]">Quick Actions</p>
                <button className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-left text-sm hover:bg-slate-50" onClick={() => setOpenForm(true)} type="button">Add New Vendor</button>
              </div>
            </aside>
          </div>
        </div>

        {openForm ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" onClick={() => setOpenForm(false)}>
            <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-semibold text-[#0F172A]">Add Vendor</h3>
                  <p className="text-sm text-slate-600">Create a supplier record for procurement workflows.</p>
                </div>
                <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" onClick={() => setOpenForm(false)} type="button">Close</button>
              </div>

              <form className="grid gap-3 md:grid-cols-2" onSubmit={submit}>
                {formError ? (
                  <div className="md:col-span-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div>
                ) : null}
                <input placeholder="Vendor Name" required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
                <div>
                  <input placeholder="Mobile" value={form.mobile} onChange={(e) => setForm((p) => ({ ...p, mobile: e.target.value }))} />
                  {fieldErrors.mobile ? <p className="mt-1 text-xs text-red-600">{fieldErrors.mobile}</p> : null}
                </div>
                <div>
                  <input placeholder="GSTIN" value={form.gstin} onChange={(e) => setForm((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))} />
                  {fieldErrors.gstin ? <p className="mt-1 text-xs text-red-600">{fieldErrors.gstin}</p> : null}
                </div>
                <input placeholder="Address" value={form.address} onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))} />
                <div className="md:col-span-2 flex justify-end gap-2 pt-1">
                  <button className="onboard-btn-secondary" onClick={() => setOpenForm(false)} type="button">Cancel</button>
                  <ButtonLoader className="onboard-btn-primary" isLoading={createVendor.isPending} loadingText="Adding vendor..." tone="light" type="submit">
                    Save Vendor
                  </ButtonLoader>
                </div>
              </form>
            </div>
          </div>
        ) : null}
      </DashboardShell>
    </AuthGuard>
  );
}

function StatCard({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-sm font-medium text-slate-600">{label}</p>
      <p className="mt-1 text-4xl font-semibold tracking-tight text-[#0F172A]">{value}</p>
      <p className="text-sm text-slate-500">{note}</p>
    </div>
  );
}
