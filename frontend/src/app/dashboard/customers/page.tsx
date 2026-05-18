"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { EmptyState } from "@/components/dashboard/widgets/EmptyState";
import { ErrorState, RetryState } from "@/components/feedback";
import { ButtonLoader, CardSkeleton, TableSkeleton } from "@/components/ui/loading";
import { useCreateCustomer, useCustomers, useDeleteCustomer } from "@/modules/master-data/hooks";
import { useCustomerDashboard, useCustomerOutstanding } from "@/modules/customer/hooks";
import { useCustomerStore } from "@/modules/customer/store";
import { errorMapper } from "@/utils/error";

type FilterTab = "ALL" | "ACTIVE" | "INACTIVE";

export default function CustomersPage() {
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<FilterTab>("ALL");
  const [page, setPage] = useState(1);
  const [outstandingPage, setOutstandingPage] = useState(1);
  const pageSize = 20;
  const [outstandingSearch, setOutstandingSearch] = useState("");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [stateFilter, setStateFilter] = useState("");
  const [districtFilter, setDistrictFilter] = useState("");
  const [minOutstanding, setMinOutstanding] = useState("");
  const [maxOutstanding, setMaxOutstanding] = useState("");

  const { data: customers, isLoading: customersLoading, error: customersError, refetch } = useCustomers({ search, status: tab, page, pageSize });
  const dashboard = useCustomerDashboard();
  const outstanding = useCustomerOutstanding({
    page: outstandingPage,
    pageSize: 10,
    search: outstandingSearch || undefined,
    overdueOnly: overdueOnly || undefined,
    state: stateFilter || undefined,
    district: districtFilter || undefined,
    minOutstanding: minOutstanding ? Number(minOutstanding) : undefined,
    maxOutstanding: maxOutstanding ? Number(maxOutstanding) : undefined
  });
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
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <CardSkeleton /><CardSkeleton /><CardSkeleton /><CardSkeleton />
        </div>
        <TableSkeleton rows={6} columns={6} />
      </div>
    );
  }

  if (customersError) return <RetryState message="Unable to load customers right now." onRetry={() => void refetch()} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-4xl font-semibold tracking-tight text-[#0F172A]">Customers</h2>
          <p className="text-sm text-slate-600">Manage your buyers, billing details and outstanding records.</p>
        </div>
        <button className="onboard-btn-primary px-5" onClick={() => { setOpenForm(true); setFormError(null); setFieldErrors({}); }} type="button">+ Add Customer</button>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Customers" value={String(stats.total)} note="Current page" />
        <StatCard label="Active Customers" value={String(stats.active)} note="Currently active" />
        <StatCard label="Inactive" value={String(stats.inactive)} note="Need follow-up" />
        <StatCard label="New This Month" value={String(stats.thisMonth)} note="Joined this month" />
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Total Sales" value={dashboard.data?.totalSales ?? cachedOutstandingDashboard?.totalSales ?? "0"} note="Server summary" />
        <StatCard label="Total Received" value={dashboard.data?.totalReceived ?? cachedOutstandingDashboard?.totalReceived ?? "0"} note="Server summary" />
        <StatCard label="Outstanding" value={dashboard.data?.totalOutstanding ?? cachedOutstandingDashboard?.totalOutstanding ?? "0"} note="Server summary" />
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

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="text-lg font-semibold text-slate-900">Outstanding Dashboard</h3>
        <div className="mt-3 grid gap-2 md:grid-cols-6">
          <input placeholder="Search customer/mobile/GSTIN" value={outstandingSearch} onChange={(e) => { setOutstandingSearch(e.target.value); setOutstandingPage(1); }} />
          <input placeholder="State" value={stateFilter} onChange={(e) => { setStateFilter(e.target.value); setOutstandingPage(1); }} />
          <input placeholder="District" value={districtFilter} onChange={(e) => { setDistrictFilter(e.target.value); setOutstandingPage(1); }} />
          <input inputMode="decimal" placeholder="Min outstanding" value={minOutstanding} onChange={(e) => { setMinOutstanding(e.target.value); setOutstandingPage(1); }} />
          <input inputMode="decimal" placeholder="Max outstanding" value={maxOutstanding} onChange={(e) => { setMaxOutstanding(e.target.value); setOutstandingPage(1); }} />
          <button className={`rounded-lg border px-3 py-2 text-sm ${overdueOnly ? "border-amber-300 bg-amber-50 text-amber-800" : "border-slate-300"}`} onClick={() => { setOverdueOnly((v) => !v); setOutstandingPage(1); }} type="button">
            {overdueOnly ? "Overdue only: ON" : "Overdue only: OFF"}
          </button>
        </div>
        {outstanding.isLoading ? <div className="mt-3"><TableSkeleton rows={4} columns={5} /></div> : null}
        {outstanding.error ? <div className="mt-3"><RetryState message="Unable to load outstanding rows." onRetry={() => void outstanding.refetch()} /></div> : null}
        {outstanding.data?.rows?.length ? (
          <div className="mt-3">
            <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr] gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
              <span>Customer</span><span>Outstanding</span><span>Last Sale</span><span>District</span><span>State</span>
            </div>
            {outstanding.data.rows.map((row) => (
              <div key={row.id} className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr] gap-2 border-b border-slate-100 px-3 py-2 text-sm">
                <span className="font-medium text-slate-800">{row.customer.name}</span>
                <span>{row.currentOutstanding}</span>
                <span>{row.lastSaleDate ? new Date(row.lastSaleDate).toLocaleDateString() : "-"}</span>
                <span>{row.customer.district ?? "-"}</span>
                <span>{row.customer.state ?? "-"}</span>
              </div>
            ))}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50" disabled={outstandingPage <= 1} onClick={() => setOutstandingPage((p) => Math.max(1, p - 1))}>Prev</button>
              <span className="text-sm text-slate-600">Page {outstanding.data.page}</span>
              <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50" disabled={outstanding.data.page * outstanding.data.pageSize >= outstanding.data.total} onClick={() => setOutstandingPage((p) => p + 1)}>Next</button>
            </div>
          </div>
        ) : !outstanding.isLoading && !outstanding.error ? <div className="mt-3 text-sm text-slate-500">No outstanding rows match current filters.</div> : null}
      </section>

      <section className="grid gap-3 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h3 className="text-lg font-semibold text-slate-900">Top Outstanding</h3>
          <div className="mt-2 space-y-2">
            {(dashboard.data?.topOutstandingCustomers ?? []).map((row) => (
              <div key={row.id} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm">
                <span>{row.customer.name}</span>
                <span className="font-semibold">{row.currentOutstanding}</span>
              </div>
            ))}
            {!(dashboard.data?.topOutstandingCustomers?.length) ? <p className="text-sm text-slate-500">No outstanding customers.</p> : null}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h3 className="text-lg font-semibold text-slate-900">Recent Settlements</h3>
          <div className="mt-2 space-y-2">
            {(dashboard.data?.recentSettlements ?? []).map((row) => (
              <div key={row.id} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm">
                <span>{row.customer.name}</span>
                <span>{row.amount}</span>
              </div>
            ))}
            {!(dashboard.data?.recentSettlements?.length) ? <p className="text-sm text-slate-500">No settlement activity.</p> : null}
          </div>
        </div>
      </section>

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
            <input className="max-w-xs" placeholder="Search customers..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
        </div>

        <div className="grid grid-cols-[2fr_1.2fr_1.4fr_1fr_0.8fr_auto] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
          <span>Customer Name</span><span>Mobile</span><span>GSTIN</span><span>District</span><span>Status</span><span>Actions</span>
        </div>

        {rows.length ? rows.map((row) => (
          <div key={row.id} className="grid grid-cols-[2fr_1.2fr_1.4fr_1fr_0.8fr_auto] gap-2 border-b border-slate-100 px-4 py-3 text-sm">
            <div>
              <p className="font-semibold text-slate-800">{row.name}</p>
              <p className="text-xs text-slate-500">{row.state ?? "-"}</p>
            </div>
            <span>{row.mobile ?? "-"}</span>
            <span>{row.gstin ?? "-"}</span>
            <span>{row.district ?? "-"}</span>
            <span className={`inline-flex h-7 items-center rounded-full px-2 text-xs font-semibold ${row.status === "ACTIVE" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{row.status === "ACTIVE" ? "Active" : "Inactive"}</span>
            <div className="flex gap-2">
              <Link className="rounded-lg border border-slate-300 px-2 py-1 text-xs" href={`/dashboard/customers/${row.id}`}>View</Link>
              <button className="rounded-lg border border-slate-300 px-2 py-1 text-xs" onClick={() => disableCustomer.mutate(row.id)}>Set Inactive</button>
            </div>
          </div>
        )) : <div className="p-4"><EmptyState title="No customers found" description="Add your first customer to get started." /></div>}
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
                <p className="text-sm text-slate-600">Create a buyer record for billing and dispatch workflows.</p>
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
