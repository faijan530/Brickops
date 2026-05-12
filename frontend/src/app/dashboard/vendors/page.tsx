"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { ErrorState, RetryState } from "@/components/feedback";
import { CardSkeleton, TableSkeleton } from "@/components/ui/loading";
import { getErrorMessage } from "@/utils/error";
import { useCreateVendor, useDisableVendor, useVendorDashboard, useVendorList, useUpdateVendor, useVendorSync, useVendorPaymentQueueSync } from "@/modules/vendor/hooks";
import { useVendorStore } from "@/modules/vendor/store";
import { useAuthStore } from "@/store/auth.store";

const emptyToUndefined = (value?: string) => {
  const normalized = value?.trim();
  return normalized ? normalized : undefined;
};

const emptyToNull = (value?: string) => {
  const normalized = value?.trim();
  return normalized ? normalized : null;
};

type VendorFormValues = {
  name: string;
  mobile?: string;
  gstin?: string;
  address?: string;
  district?: string;
  state?: string;
  notes?: string;
  status?: "ACTIVE" | "INACTIVE";
};

export default function VendorsPage() {
  useVendorPaymentQueueSync();

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"ACTIVE" | "INACTIVE" | "ALL">("ALL");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [openCreate, setOpenCreate] = useState(false);
  const [editingVendorId, setEditingVendorId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const vendorList = useVendorList({ search, status, page, pageSize });
  const dashboard = useVendorDashboard();
  const createVendor = useCreateVendor();
  const updateVendor = useUpdateVendor();
  const disableVendor = useDisableVendor();
  const sync = useVendorSync();

  const cachedVendors = useVendorStore((s) => s.vendors);
  const cachedSummaries = useVendorStore((s) => s.summaries);
  const queueSize = useVendorStore((s) => s.queue.length);
  const queue = useVendorStore((s) => s.queue);
  const currentUserId = useAuthStore((s) => s.user?.id);
  const updatePaymentState = useVendorStore((s) => s.updatePaymentState);

  const queueStats = useMemo(() => {
    const mine = queue.filter((q) => !q.queuedByUserId || q.queuedByUserId === currentUserId);
    return {
      pending: mine.filter((q) => (q.state ?? "pending") === "pending").length,
      syncing: mine.filter((q) => q.state === "syncing").length,
      failed: mine.filter((q) => q.state === "failed").length
    };
  }, [queue, currentUserId]);

  const createForm = useForm<VendorFormValues>({ defaultValues: { name: "" } });
  const editForm = useForm<VendorFormValues>({ defaultValues: { name: "", status: "ACTIVE" } });

  const vendorRows = useMemo(() => {
    const rows = vendorList.data ?? [];
    return rows.map((v) => ({ ...v, currentOutstanding: v.accountSummary?.currentOutstanding ?? "0" }));
  }, [vendorList.data]);

  const fallbackRows = useMemo(() => {
    if (!vendorList.error) return [] as Array<(typeof vendorRows)[number]>;
    const q = search.trim().toLowerCase();
    const rows = cachedVendors.filter((v) => {
      if (status !== "ALL" && v.status !== status) return false;
      if (!q) return true;
      return [v.name, v.mobile ?? "", v.gstin ?? ""].some((value) => value.toLowerCase().includes(q));
    });
    const summaryMap = new Map(cachedSummaries.map((x) => [x.vendorId, x.currentOutstanding]));
    return rows.map((v) => ({ ...v, currentOutstanding: summaryMap.get(v.id) ?? v.accountSummary?.currentOutstanding ?? "0" }));
  }, [vendorList.error, cachedVendors, cachedSummaries, search, status]);

  const isFallbackMode = Boolean(vendorList.error && !vendorList.data);
  const rows = isFallbackMode ? fallbackRows.slice((page - 1) * pageSize, page * pageSize) : vendorRows;
  const canGoPrev = page > 1;
  const canGoNext = isFallbackMode ? page * pageSize < fallbackRows.length : rows.length === pageSize;

  const dashboardTotals = useMemo(() => {
    if (dashboard.data) {
      return {
        totalPaid: Number(dashboard.data.totalPaid ?? 0),
        totalOutstanding: Number(dashboard.data.totalOutstanding ?? 0)
      };
    }

    const cachedTotalPaid = cachedSummaries.reduce((acc, row) => acc + Number(row.totalPaid), 0);
    const cachedTotalOutstanding = cachedSummaries.reduce((acc, row) => acc + Number(row.currentOutstanding), 0);
    return { totalPaid: cachedTotalPaid, totalOutstanding: cachedTotalOutstanding };
  }, [dashboard.data, cachedSummaries]);

  const editingVendor = useMemo(() => rows.find((row) => row.id === editingVendorId) ?? null, [rows, editingVendorId]);

  const resetMessages = () => {
    setActionError(null);
    setFormError(null);
    setFormSuccess(null);
  };

  const onCreate = createForm.handleSubmit(async (values) => {
    resetMessages();
    try {
      await createVendor.mutateAsync({
        name: values.name.trim(),
        mobile: emptyToUndefined(values.mobile),
        gstin: emptyToUndefined(values.gstin)?.toUpperCase(),
        address: emptyToUndefined(values.address),
        district: emptyToUndefined(values.district),
        state: emptyToUndefined(values.state),
        notes: emptyToUndefined(values.notes)
      });
      createForm.reset({ name: "" });
      setOpenCreate(false);
      setFormSuccess("Vendor created successfully.");
    } catch (error) {
      setFormError(getErrorMessage(error, "Unable to create vendor."));
    }
  });

  const onUpdate = editForm.handleSubmit(async (values) => {
    if (!editingVendorId) return;
    resetMessages();
    try {
      await updateVendor.mutateAsync({
        id: editingVendorId,
        payload: {
          name: values.name.trim(),
          mobile: emptyToNull(values.mobile),
          gstin: emptyToNull(values.gstin)?.toUpperCase() ?? null,
          address: emptyToNull(values.address),
          district: emptyToNull(values.district),
          state: emptyToNull(values.state),
          notes: emptyToNull(values.notes),
          status: values.status
        }
      });
      setEditingVendorId(null);
      setFormSuccess("Vendor updated successfully.");
    } catch (error) {
      setFormError(getErrorMessage(error, "Unable to update vendor."));
    }
  });

  const exportRows = () => {
    const headers = ["Name", "Mobile", "GSTIN", "Outstanding", "Status"];
    const lines = rows.map((r) => [r.name, r.mobile ?? "", r.gstin ?? "", r.currentOutstanding, r.status]);
    const csv = [headers, ...lines].map((line) => line.map((x) => `"${String(x).replaceAll('"', '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vendors-page-${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (vendorList.isLoading || dashboard.isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4"><CardSkeleton /><CardSkeleton /><CardSkeleton /><CardSkeleton /></div>
        <TableSkeleton rows={8} columns={6} />
      </div>
    );
  }

  if (vendorList.error && !cachedVendors.length) return <RetryState message="Unable to load vendors." onRetry={() => void vendorList.refetch()} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Vendors</h1>
          <p className="text-sm text-slate-600">Manage supplier records and accounts.</p>
        </div>
        <button className="onboard-btn-secondary" onClick={() => sync.mutate()} type="button">Sync Offline Cache</button>
      </div>

      {isFallbackMode ? <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">Using cached vendor data due to API failure.</p> : null}
      {!dashboard.data && cachedSummaries.length > 0 ? <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">Using cached financial summary due to API failure.</p> : null}
      {queueSize > 0 ? (
        <p className="rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-sm text-violet-800">
          Vendor payment queue: pending {queueStats.pending}, syncing {queueStats.syncing}, failed {queueStats.failed}.
        </p>
      ) : null}
      {queueStats.failed > 0 ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          <div className="flex items-center justify-between gap-2">
            <span>{queueStats.failed} payment(s) failed to sync.</span>
            <button
              className="rounded-lg border border-rose-300 px-2 py-1 text-xs font-semibold"
              type="button"
              onClick={() => {
                queue.forEach((item) => {
                  if (item.state === "failed") updatePaymentState(item.localId, "pending", null);
                });
              }}
            >
              Retry Failed
            </button>
          </div>
        </div>
      ) : null}
      {formSuccess ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{formSuccess}</p> : null}
      {formError ? <ErrorState message={formError} /> : null}
      {actionError ? <ErrorState message={actionError} /> : null}

      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Vendors" value={String(isFallbackMode ? fallbackRows.length : vendorRows.length)} subLabel="Active vendors" tone="neutral" />
        <StatCard label="Total Outstanding" value={formatCurrency(dashboardTotals.totalOutstanding)} subLabel="Payables" tone="danger" />
        <StatCard label="Total Paid" value={formatCurrency(dashboardTotals.totalPaid)} subLabel="Settled" tone="success" />
        <StatCard label="Offline Queue" value={String(queueSize)} subLabel="Pending sync" tone="info" />
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div className="flex flex-1 flex-wrap gap-2">
            <input className="min-w-[220px] flex-1" placeholder="Search vendor by name, mobile, GSTIN" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            <select className="w-[170px]" value={status} onChange={(e) => { setStatus(e.target.value as "ACTIVE" | "INACTIVE" | "ALL"); setPage(1); }}>
              <option value="ALL">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
          <div className="flex gap-2">
            <button className="onboard-btn-secondary" onClick={exportRows} type="button">Export</button>
            <button className="onboard-btn-primary" onClick={() => { setOpenCreate(true); resetMessages(); }} type="button">Add Vendor</button>
          </div>
        </div>

        <div className="hidden md:block">
          <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
            <span>Vendor Name</span><span>Mobile</span><span>GSTIN</span><span>Outstanding</span><span>Status</span><span>Actions</span>
          </div>
          {rows.length === 0 ? <div className="p-8 text-center text-sm text-slate-500">No vendors found for current filters.</div> : null}
          {rows.map((v) => (
            <div key={v.id} className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] items-center gap-2 border-b border-slate-100 px-4 py-3 text-sm">
              <div>
                <p className="font-semibold text-slate-900">{v.name}</p>
                <p className="text-xs text-slate-500">Supplier</p>
              </div>
              <span>{v.mobile ?? "-"}</span>
              <span>{v.gstin ?? "-"}</span>
              <span className={Number(v.currentOutstanding) > 0 ? "font-semibold text-rose-600" : "font-semibold text-emerald-600"}>{formatCurrency(Number(v.currentOutstanding))}</span>
              <StatusBadge status={v.status} />
              <div className="flex items-center gap-2">
                <Link className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700" href={`/dashboard/vendors/${v.id}`}>Open Account</Link>
                <button
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
                  onClick={() => {
                    setEditingVendorId(v.id);
                    editForm.reset({
                      name: v.name,
                      mobile: v.mobile ?? undefined,
                      gstin: v.gstin ?? undefined,
                      address: v.address ?? undefined,
                      district: v.district ?? undefined,
                      state: v.state ?? undefined,
                      notes: v.notes ?? undefined,
                      status: v.status
                    });
                  }}
                  type="button"
                >
                  Edit
                </button>
                <button
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
                  disabled={disableVendor.isPending}
                  onClick={async () => {
                    resetMessages();
                    try {
                      await disableVendor.mutateAsync(v.id);
                      setFormSuccess("Vendor disabled successfully.");
                    } catch (error) {
                      setActionError(getErrorMessage(error, "Unable to disable vendor."));
                    }
                  }}
                  type="button"
                >
                  {disableVendor.isPending ? "Disabling..." : "Disable"}
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-3 p-3 md:hidden">
          {rows.length === 0 ? <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-center text-sm text-slate-500">No vendors found.</div> : null}
          {rows.map((v) => (
            <article key={v.id} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-900">{v.name}</p>
                  <p className="text-xs text-slate-500">{v.mobile ?? "No mobile"}</p>
                </div>
                <StatusBadge status={v.status} />
              </div>
              <p className="mt-2 text-xs text-slate-500">GSTIN: {v.gstin ?? "-"}</p>
              <p className={Number(v.currentOutstanding) > 0 ? "mt-1 text-sm font-semibold text-rose-600" : "mt-1 text-sm font-semibold text-emerald-600"}>Outstanding: {formatCurrency(Number(v.currentOutstanding))}</p>
              <div className="mt-3 flex gap-2">
                <Link className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-center text-xs font-semibold text-slate-700" href={`/dashboard/vendors/${v.id}`}>Open Account</Link>
                <button
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
                  onClick={() => {
                    setEditingVendorId(v.id);
                    editForm.reset({
                      name: v.name,
                      mobile: v.mobile ?? undefined,
                      gstin: v.gstin ?? undefined,
                      address: v.address ?? undefined,
                      district: v.district ?? undefined,
                      state: v.state ?? undefined,
                      notes: v.notes ?? undefined,
                      status: v.status
                    });
                  }}
                  type="button"
                >
                  Edit
                </button>
                <button
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
                  disabled={disableVendor.isPending}
                  onClick={async () => {
                    resetMessages();
                    try {
                      await disableVendor.mutateAsync(v.id);
                      setFormSuccess("Vendor disabled successfully.");
                    } catch (error) {
                      setActionError(getErrorMessage(error, "Unable to disable vendor."));
                    }
                  }}
                  type="button"
                >
                  Disable
                </button>
              </div>
            </article>
          ))}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 p-4">
          <button className="rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:opacity-50" disabled={!canGoPrev} onClick={() => setPage((p) => Math.max(1, p - 1))} type="button">Previous</button>
          <span className="text-sm text-slate-600">Page {page}</span>
          <button className="rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:opacity-50" disabled={!canGoNext} onClick={() => setPage((p) => p + 1)} type="button">Next</button>
        </div>
      </section>

      <ModalForm
        description="Add vendor"
        isOpen={openCreate}
        onClose={() => setOpenCreate(false)}
        onSubmit={onCreate}
        title="Add Vendor"
        form={createForm}
        isSubmitting={createVendor.isPending}
      />

      <ModalForm
        description="Edit vendor"
        isOpen={Boolean(editingVendor)}
        onClose={() => setEditingVendorId(null)}
        onSubmit={onUpdate}
        title="Edit Vendor"
        form={editForm}
        isSubmitting={updateVendor.isPending}
        includeStatus
      />
    </div>
  );
}

function ModalForm({
  isOpen,
  onClose,
  onSubmit,
  title,
  form,
  isSubmitting,
  includeStatus,
  description
}: {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (event?: any) => Promise<void> | void;
  title: string;
  form: ReturnType<typeof useForm<VendorFormValues>>;
  isSubmitting: boolean;
  includeStatus?: boolean;
  description: string;
}) {
  if (!isOpen) return null;

  return (
    <div aria-label={description} className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/40 p-4" role="dialog">
      <section className="max-h-[92vh] w-full max-w-2xl overflow-auto rounded-2xl bg-white p-4 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xl font-semibold text-slate-900">{title}</h3>
          <button className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700" onClick={onClose} type="button">Close</button>
        </div>
        <form className="grid gap-2 md:grid-cols-2" onSubmit={onSubmit}>
          <input placeholder="Vendor name" {...form.register("name", { required: "Vendor name is required", minLength: { value: 2, message: "Minimum 2 characters required" } })} />
          <input placeholder="Mobile" {...form.register("mobile", { pattern: { value: /^[6-9]\d{9}$/, message: "Enter a valid 10-digit mobile" } })} />
          <input placeholder="GSTIN" {...form.register("gstin", { pattern: { value: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[A-Z0-9]{3}$/, message: "Enter a valid GSTIN" } })} />
          <input placeholder="Address" {...form.register("address")} />
          <input placeholder="District" {...form.register("district")} />
          <input placeholder="State" {...form.register("state")} />
          {includeStatus ? (
            <select {...form.register("status")}>
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
            </select>
          ) : null}
          <textarea className="md:col-span-2" placeholder="Notes" {...form.register("notes")} />
          <p className="md:col-span-2 text-xs text-rose-600">{form.formState.errors.name?.message || form.formState.errors.mobile?.message || form.formState.errors.gstin?.message || ""}</p>
          <div className="md:col-span-2 flex justify-end gap-2">
            <button className="onboard-btn-secondary" onClick={onClose} type="button">Cancel</button>
            <button className="onboard-btn-primary" disabled={isSubmitting} type="submit">{isSubmitting ? "Saving..." : "Save"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function StatCard({ label, value, subLabel, tone }: { label: string; value: string; subLabel: string; tone: "neutral" | "danger" | "success" | "info" }) {
  const toneClass = {
    neutral: "text-slate-900",
    danger: "text-rose-600",
    success: "text-emerald-600",
    info: "text-blue-600"
  }[tone];
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-sm text-slate-600">{label}</p>
      <p className={`mt-1 text-3xl font-semibold ${toneClass}`}>{value}</p>
      <p className="mt-1 text-xs text-slate-500">{subLabel}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: "ACTIVE" | "INACTIVE" }) {
  return (
    <span className={status === "ACTIVE" ? "inline-flex rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700" : "inline-flex rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-700"}>
      {status}
    </span>
  );
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
}
