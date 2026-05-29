"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { EmptyState } from "@/components/dashboard/widgets/EmptyState";
import { ErrorState, RetryState } from "@/components/feedback";
import { ButtonLoader, CardSkeleton, TableSkeleton } from "@/components/ui/loading";
import { useCreateCustomer, useCustomers, useDeleteCustomer } from "@/modules/master-data/hooks";
import { useCustomerDashboard } from "@/modules/customer/hooks";
import { useCustomerStore } from "@/modules/customer/store";
import { errorMapper } from "@/utils/error";

type FilterTab = "ALL" | "ACTIVE" | "INACTIVE";

export default function CustomersPage() {
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<FilterTab>("ALL");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const { data: customers, isLoading: customersLoading, error: customersError, refetch } = useCustomers({ search, status: tab, page, pageSize });
  const dashboard = useCustomerDashboard();
  const cachedOutstandingDashboard = useCustomerStore((s) => s.outstandingDashboardCache);
  const lastSyncAt = useCustomerStore((s) => s.lastSyncAt);
  const paymentQueue = useCustomerStore((s) => s.queue);
  const saleQueue = useCustomerStore((s) => s.saleQueue);
  const queueStats = useMemo(() => {
    const all = [...paymentQueue, ...saleQueue];
    return {
      total: all.length,
      pending: all.filter((q) => q.state === "pending" || !q.state).length,
      syncing: all.filter((q) => q.state === "syncing").length,
      failed: all.filter((q) => q.state === "failed").length
    };
  }, [paymentQueue, saleQueue]);
  const createCustomer = useCreateCustomer();
  const disableCustomer = useDeleteCustomer();

  const [openForm, setOpenForm] = useState(false);
  const [form, setForm] = useState({ name: "", mobile: "", gstin: "", district: "", state: "", address: "", deliveryNotes: "", transportNotes: "", creditLimit: "", notes: "" });
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ mobile?: string; gstin?: string }>({});

  const rows = useMemo(() => customers ?? [], [customers]);

  const stats = useMemo(() => {
    const active = rows.filter((row) => row.status === "ACTIVE").length;
    const thisMonth = rows.filter((row) => new Date(row.createdAt).getMonth() === new Date().getMonth() && new Date(row.createdAt).getFullYear() === new Date().getFullYear()).length;
    return { total: rows.length, active, inactive: rows.length - active, thisMonth };
  }, [rows]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    try {
      await createCustomer.mutateAsync({
        name: form.name,
        mobile: form.mobile || undefined,
        gstin: form.gstin || undefined,
        district: form.district || undefined,
        state: form.state || undefined,
        address: form.address || undefined,
        deliveryNotes: form.deliveryNotes || undefined,
        transportNotes: form.transportNotes || undefined,
        creditLimit: form.creditLimit ? Number(form.creditLimit) : undefined,
        notes: form.notes || undefined,
        idempotencyKey: crypto.randomUUID()
      });
      setForm({ name: "", mobile: "", gstin: "", district: "", state: "", address: "", deliveryNotes: "", transportNotes: "", creditLimit: "", notes: "" });
      setOpenForm(false);
    } catch (error) {
      const mapped = errorMapper(error);
      if (mapped.code === "CUSTOMER_DUPLICATE_MOBILE") {
        setFieldErrors({ mobile: "Mobile number already exists for this tenant." });
        setFormError("Mobile number already exists. Please use a different number.");
        return;
      }
      if (mapped.code === "CUSTOMER_DUPLICATE_GSTIN") {
        setFieldErrors({ gstin: "GSTIN already exists for this tenant." });
        setFormError("GSTIN already exists. Please check and try again.");
        return;
      }
      setFormError(mapped.userMessage);
    }
  };

  if (customersLoading) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-slate-600">Loading customers...</p>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <CardSkeleton /><CardSkeleton /><CardSkeleton /><CardSkeleton />
        </div>
        <p className="text-sm text-slate-600">Loading outstanding information...</p>
        <TableSkeleton rows={6} columns={6} />
      </div>
    );
  }

  if (customersError) return <RetryState message="Unable to load customers right now. Please refresh the page and try again." onRetry={() => void refetch()} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-3xl font-semibold tracking-tight text-[#0F172A] md:text-4xl">Customers</h2>
          <p className="text-sm text-slate-600">Manage buyers, billing details and outstanding records.</p>
        </div>
        <button className="onboard-btn-primary px-5" onClick={() => { setOpenForm(true); setFormError(null); setFieldErrors({}); }} type="button">+ Add Customer</button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Customers" value={String(stats.total)} note="Current page" />
        <StatCard label="Outstanding Amount" value={dashboard.data?.totalOutstanding ?? cachedOutstandingDashboard?.totalOutstanding ?? "0"} note="Server summary" />
        <StatCard label="Outstanding Customers" value={String(dashboard.data?.outstandingCustomers ?? cachedOutstandingDashboard?.outstandingCustomers ?? 0)} note="Server summary" />
        <StatCard label="Overdue Customers" value={String(dashboard.data?.overdueCustomers ?? cachedOutstandingDashboard?.overdueCustomers ?? 0)} note="30+ days" />
      </div>
      {!dashboard.data && cachedOutstandingDashboard ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Offline fallback: showing cached outstanding snapshot. {lastSyncAt ? `Last sync ${new Date(lastSyncAt).toLocaleString()}` : ""}
        </div>
      ) : null}
      {queueStats.total > 0 ? (
        <div className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs text-violet-800">
          Customer queue: pending {queueStats.pending}, syncing {queueStats.syncing}, failed {queueStats.failed}. {lastSyncAt ? `Last sync ${new Date(lastSyncAt).toLocaleString()}` : "Not synced yet."}
        </div>
      ) : null}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 text-sm font-semibold">
              {(["ALL", "ACTIVE", "INACTIVE"] as const).map((item) => (
                <button key={item} type="button" className={`rounded-lg px-3 py-1.5 ${tab === item ? "bg-orange-50 text-[#C2410C]" : "text-slate-600 hover:bg-slate-50"}`} onClick={() => { setTab(item); setPage(1); }}>
                  {item === "ALL" ? "All Customers" : item[0] + item.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
            <input className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm md:w-auto" placeholder="Search customer by name, mobile, GSTIN, district" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
        </div>

        <div className="hidden grid-cols-[2fr_1fr_1fr_1fr_1fr_0.8fr_auto] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 md:grid">
          <span>Customer</span><span>Mobile</span><span>District</span><span>Outstanding</span><span>Last Sale</span><span>Status</span><span>Actions</span>
        </div>

        {rows.length ? rows.map((row) => (
          <div key={row.id} className="border-b border-slate-100 px-4 py-3">
            <div className="space-y-3 md:hidden">
              <div>
                <p className="font-semibold text-slate-800">{row.name}</p>
                <p className="text-xs text-slate-500">{row.mobile ?? "-"}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Outstanding</p>
                <p className={`text-sm font-semibold ${outstandingTone(row.accountSummary?.currentOutstanding)}`}>{row.accountSummary?.currentOutstanding ?? "₹0"}</p>
              </div>
              <p className="text-sm text-slate-600">{row.district ?? "-"}</p>
              <div className="flex items-center justify-between gap-2">
                <Link className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium" href={`/dashboard/customers/${row.id}`}>View</Link>
                <details className="relative">
                  <summary className="cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 text-xs list-none">⋯</summary>
                  <div className="absolute right-0 z-10 mt-1 w-40 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
                    <Link className="block rounded-md px-2 py-1.5 text-xs hover:bg-slate-50" href={`/dashboard/customers/${row.id}`}>View Profile</Link>
                    <Link className="block rounded-md px-2 py-1.5 text-xs hover:bg-slate-50" href={`/dashboard/customers/${row.id}`}>Edit Customer</Link>
                    <button className="block w-full rounded-md px-2 py-1.5 text-left text-xs hover:bg-slate-50" onClick={() => disableCustomer.mutate(row.id)} type="button">
                      {row.status === "ACTIVE" ? "Set Inactive" : "Set Active"}
                    </button>
                  </div>
                </details>
              </div>
            </div>
            <div className="hidden grid-cols-[2fr_1fr_1fr_1fr_1fr_0.8fr_auto] items-center gap-2 text-sm md:grid">
              <div>
                <p className="font-semibold text-slate-800">{row.name}</p>
                <p className="text-xs text-slate-500">{row.state ?? "-"}</p>
              </div>
              <span>{row.mobile ?? "-"}</span>
              <span>{row.district ?? "-"}</span>
              <span className={`font-semibold ${outstandingTone(row.accountSummary?.currentOutstanding)}`}>{row.accountSummary?.currentOutstanding ?? "₹0"}</span>
              <span>{row.accountSummary?.lastSaleDate ? new Date(row.accountSummary.lastSaleDate).toLocaleDateString() : "-"}</span>
              <span className={`inline-flex h-7 items-center rounded-full px-2 text-xs font-semibold ${row.status === "ACTIVE" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{row.status === "ACTIVE" ? "Active" : "Inactive"}</span>
              <div className="flex items-center gap-2">
                <Link className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-medium" href={`/dashboard/customers/${row.id}`}>View</Link>
                <details className="relative">
                  <summary className="cursor-pointer rounded-lg border border-slate-300 px-2 py-1 text-xs list-none">⋯</summary>
                  <div className="absolute right-0 z-10 mt-1 w-40 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
                    <Link className="block rounded-md px-2 py-1.5 text-xs hover:bg-slate-50" href={`/dashboard/customers/${row.id}`}>View Profile</Link>
                    <Link className="block rounded-md px-2 py-1.5 text-xs hover:bg-slate-50" href={`/dashboard/customers/${row.id}`}>Edit Customer</Link>
                    <button className="block w-full rounded-md px-2 py-1.5 text-left text-xs hover:bg-slate-50" onClick={() => disableCustomer.mutate(row.id)} type="button">
                      {row.status === "ACTIVE" ? "Set Inactive" : "Set Active"}
                    </button>
                  </div>
                </details>
              </div>
            </div>
          </div>
        )) : (
          <div className="p-4">
            <EmptyState
              title={search || tab !== "ALL" ? "No customers match your search criteria." : "No customers found."}
              description={search || tab !== "ALL" ? "Try changing your filters or search term." : "Start by adding your first customer to begin managing sales and outstanding records."}
            />
          </div>
        )}
      </section>

      <div className="flex items-center justify-end gap-2">
        <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Prev</button>
        <span className="text-sm text-slate-600">Page {page}</span>
        <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50" disabled={(rows.length ?? 0) < pageSize} onClick={() => setPage((p) => p + 1)}>Next</button>
      </div>

      {openForm ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" onClick={() => setOpenForm(false)}>
          <div className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-2xl font-semibold text-[#0F172A]">Add Customer</h3>
                <p className="text-sm text-slate-600">Create a buyer record for billing and sales workflows.</p>
              </div>
              <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" onClick={() => setOpenForm(false)} type="button">Close</button>
            </div>

            <form className="grid gap-3 md:grid-cols-2" onSubmit={submit}>
              {formError ? <div className="md:col-span-2"><ErrorState message={formError} /></div> : null}
              <input placeholder="Customer Name" required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
              <input placeholder="Mobile" value={form.mobile} onChange={(e) => setForm((p) => ({ ...p, mobile: e.target.value }))} />
              <input placeholder="GSTIN" value={form.gstin} onChange={(e) => setForm((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))} />
              <input placeholder="District" value={form.district} onChange={(e) => setForm((p) => ({ ...p, district: e.target.value }))} />
              <input placeholder="State" value={form.state} onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))} />
              <input placeholder="Address" value={form.address} onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))} />
              <div className="md:col-span-2 flex justify-end gap-2 pt-1">
                <button className="onboard-btn-secondary" onClick={() => setOpenForm(false)} type="button">Cancel</button>
                <ButtonLoader className="onboard-btn-primary" isLoading={createCustomer.isPending} loadingText="Adding customer..." tone="light" type="submit">Save Customer</ButtonLoader>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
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

function outstandingTone(amount?: string | null) {
  const value = Number((amount ?? "0").replace(/[^0-9.-]/g, ""));
  if (!Number.isFinite(value) || value <= 0) return "text-emerald-700";
  if (value < 50000) return "text-amber-700";
  return "text-rose-700";
}

