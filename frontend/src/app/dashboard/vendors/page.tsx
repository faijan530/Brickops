"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Ban, MoreVertical, Pencil, UserRound } from "lucide-react";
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
  openingAmount?: number;
  openingType?: "WE_OWE" | "ADVANCE";
  asOfDate?: string;
  openingRemarks?: string;
};

const vendorTableGridClass = "grid grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,2.1fr)]";
const vendorTableCellClass = "min-w-0 px-4 py-4";

export default function VendorsPage() {
  useVendorPaymentQueueSync();

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"ACTIVE" | "INACTIVE" | "ALL">("ALL");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [openCreate, setOpenCreate] = useState(false);
  const [editingVendorId, setEditingVendorId] = useState<string | null>(null);
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);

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

  const createForm = useForm<VendorFormValues>({ defaultValues: { name: "", openingType: "WE_OWE", openingAmount: 0 } });
  const editForm = useForm<VendorFormValues>({ defaultValues: { name: "", status: "ACTIVE" } });

  const vendorRows = useMemo(() => vendorList.data ?? [], [vendorList.data]);

  const fallbackRows = useMemo(() => {
    if (!vendorList.error) return [] as Array<(typeof vendorRows)[number]>;
    const q = search.trim().toLowerCase();
    const rows = cachedVendors.filter((v) => {
      if (status !== "ALL" && v.status !== status) return false;
      if (!q) return true;
      return [v.name, v.mobile ?? "", v.gstin ?? ""].some((value) => value.toLowerCase().includes(q));
    });
    const summaryMap = new Map(cachedSummaries.map((x) => [x.vendorId, x]));
    return rows.map((v) => ({ ...v, accountSummary: summaryMap.get(v.id) ?? v.accountSummary ?? null }));
  }, [vendorList.error, cachedVendors, cachedSummaries, search, status]);

  const isFallbackMode = Boolean(vendorList.error && !vendorList.data);
  const rows = isFallbackMode ? fallbackRows.slice((page - 1) * pageSize, page * pageSize) : vendorRows;
  const canGoPrev = page > 1;
  const canGoNext = isFallbackMode ? page * pageSize < fallbackRows.length : rows.length === pageSize;

  const dashboardTotals = useMemo(() => {
    if (dashboard.data) {
      return {
        totalPurchase: Number(dashboard.data.totalPurchase ?? 0),
        totalOutstanding: Number(dashboard.data.totalOutstanding ?? 0),
        totalAdvance: Number(dashboard.data.availableAdvance ?? 0)
      };
    }

    const cachedTotalPurchase = cachedSummaries.reduce((acc, row) => acc + Number(row.totalPurchase), 0);
    const cachedTotalOutstanding = cachedSummaries.reduce((acc, row) => acc + Number(row.currentOutstanding), 0);
    const cachedTotalAdvance = cachedSummaries.reduce((acc, row) => acc + Number(row.availableAdvance ?? 0), 0);
    return { totalPurchase: cachedTotalPurchase, totalOutstanding: cachedTotalOutstanding, totalAdvance: cachedTotalAdvance };
  }, [dashboard.data, cachedSummaries]);

  const editingVendor = useMemo(() => rows.find((row) => row.id === editingVendorId) ?? null, [rows, editingVendorId]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (sectionRef.current && !sectionRef.current.contains(event.target as Node)) {
        setOpenActionId(null);
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  const resetMessages = () => {
    setActionError(null);
    setFormError(null);
    setFormSuccess(null);
  };

  const onCreate = createForm.handleSubmit(async (values) => {
    resetMessages();
    try {
      const openingAmount = Number(values.openingAmount ?? 0);
      await createVendor.mutateAsync({
        name: values.name.trim(),
        mobile: emptyToUndefined(values.mobile),
        gstin: emptyToUndefined(values.gstin)?.toUpperCase(),
        address: emptyToUndefined(values.address),
        district: emptyToUndefined(values.district),
        state: emptyToUndefined(values.state),
        notes: emptyToUndefined(values.notes),
        ...(openingAmount > 0
          ? {
              openingBalance: {
                amount: openingAmount,
                balanceType: values.openingType || "WE_OWE",
                asOfDate: values.asOfDate ? new Date(`${values.asOfDate}T00:00:00.000Z`).toISOString() : undefined,
                remarks: emptyToUndefined(values.openingRemarks)
              }
            }
          : {})
      });
      createForm.reset({ name: "", openingType: "WE_OWE", openingAmount: 0 });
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
    const headers = ["Name", "Mobile", "District", "Purchases", "Due", "Advance", "Last Purchase", "Status"];
    const lines = rows.map((r) => [
      r.name,
      r.mobile ?? "",
      r.district ?? "",
      String(Number(r.accountSummary?.totalPurchase ?? 0)),
      String(Number(r.accountSummary?.currentOutstanding ?? 0)),
      String(Number(r.accountSummary?.availableAdvance ?? 0)),
      r.accountSummary?.lastPurchaseDate ?? "",
      r.status
    ]);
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
        <TableSkeleton rows={8} columns={9} />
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
        <StatCard label="Total Purchases" value={formatCurrency(dashboardTotals.totalPurchase)} subLabel="Material purchases" tone="danger" />
        <StatCard label="Total Due" value={formatCurrency(dashboardTotals.totalOutstanding)} subLabel="Outstanding amount" tone="info" />
        <StatCard label="Total Advance" value={formatCurrency(dashboardTotals.totalAdvance)} subLabel="Unused vendor advance" tone="success" />
      </section>

      <section ref={sectionRef} className="overflow-visible rounded-2xl border border-slate-200 bg-white">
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
          <div className="overflow-x-auto">
            <div className="min-w-[1120px]">
              <div className={`${vendorTableGridClass} border-b border-slate-200 bg-slate-50 text-sm font-semibold text-slate-700`}>
                <span className={`${vendorTableCellClass} text-left`}>Vendor Name</span>
                <span className={`${vendorTableCellClass} text-left`}>Mobile</span>
                <span className={`${vendorTableCellClass} text-left`}>District</span>
                <span className={`${vendorTableCellClass} text-right`}>Purchases</span>
                <span className={`${vendorTableCellClass} text-right`}>Due</span>
                <span className={`${vendorTableCellClass} text-right`}>Advance</span>
                <span className={`${vendorTableCellClass} text-right`}>Last Purchase</span>
                <span className={`${vendorTableCellClass} text-center`}>Status</span>
                <span className={`${vendorTableCellClass} text-center`}>Actions</span>
              </div>
              {rows.length === 0 ? <div className="p-8 text-center text-sm text-slate-500">No vendors found for current filters.</div> : null}
              {rows.map((v) => (
                <div key={v.id} className={`${vendorTableGridClass} items-center border-b border-slate-100 text-sm`}>
                  <div className={vendorTableCellClass}>
                    <p className="font-semibold text-slate-900">{v.name}</p>
                  </div>
                  <span className={`${vendorTableCellClass} text-left text-slate-700`}>{v.mobile ?? "-"}</span>
                  <span className={`${vendorTableCellClass} text-left text-slate-700`}>{v.district ?? "-"}</span>
                  <span className={`${vendorTableCellClass} text-right font-semibold text-rose-600`}>
                    {formatCurrency(Number(v.accountSummary?.totalPurchase ?? 0))}
                  </span>
                  <span className={`${vendorTableCellClass} text-right font-semibold ${Number(v.accountSummary?.currentOutstanding ?? 0) > 0 ? "text-rose-600" : "text-emerald-600"}`}>
                    {formatCurrency(Number(v.accountSummary?.currentOutstanding ?? 0))}
                  </span>
                  <span className={`${vendorTableCellClass} text-right font-semibold text-amber-700`}>
                    {formatCurrency(Number(v.accountSummary?.availableAdvance ?? 0))}
                  </span>
                  <span className={`${vendorTableCellClass} text-right text-slate-700`}>
                    {v.accountSummary?.lastPurchaseDate ? new Date(v.accountSummary.lastPurchaseDate).toLocaleDateString() : "-"}
                  </span>
                  <div className={`${vendorTableCellClass} flex justify-center`}>
                    <StatusBadge status={v.status} />
                  </div>
                  <div className={`${vendorTableCellClass} flex justify-center`}>
                    <div className="relative">
                      <button
                        aria-expanded={openActionId === v.id}
                        aria-label={`Open actions menu for ${v.name}`}
                        className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50"
                        onClick={() => setOpenActionId((current) => (current === v.id ? null : v.id))}
                        type="button"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                      {openActionId === v.id ? (
                        <div className="absolute right-0 top-[calc(100%+8px)] z-30 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                          <Link className="flex min-h-11 items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50" href={`/dashboard/vendors/${v.id}`} onClick={() => setOpenActionId(null)}>
                            <UserRound className="h-4 w-4 text-slate-500" />
                            <span>Open Account</span>
                          </Link>
                          <button
                            className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                            onClick={() => {
                              setOpenActionId(null);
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
                            <Pencil className="h-4 w-4 text-slate-500" />
                            <span>Edit</span>
                          </button>
                          <button
                            className="flex min-h-11 w-full items-center gap-2 border-t border-slate-100 px-3 py-2 text-left text-sm font-semibold text-rose-600 hover:bg-rose-50"
                            disabled={disableVendor.isPending}
                            onClick={async () => {
                              setOpenActionId(null);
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
                            <Ban className="h-4 w-4" />
                            <span>{disableVendor.isPending ? "Disabling..." : "Disable"}</span>
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-3 p-3 md:hidden">
          {rows.length === 0 ? <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-center text-sm text-slate-500">No vendors found.</div> : null}
          {rows.map((v) => (
            <article key={v.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <p className="font-semibold text-slate-900">{v.name}</p>
                  <p className="mt-1 text-xs text-slate-500">Supplier</p>
                </div>
                <StatusBadge status={v.status} />
              </div>
              <div className="mt-3 space-y-2 text-sm">
                <MobileInfoRow label="Mobile" value={v.mobile ?? "-"} />
                <MobileInfoRow label="District" value={v.district ?? "-"} />
                <MobileInfoRow label="Purchases" value={formatCurrency(Number(v.accountSummary?.totalPurchase ?? 0))} valueClassName="font-semibold text-rose-600" />
                <MobileInfoRow
                  label="Due"
                  value={formatCurrency(Number(v.accountSummary?.currentOutstanding ?? 0))}
                  valueClassName={Number(v.accountSummary?.currentOutstanding ?? 0) > 0 ? "font-semibold text-rose-600" : "font-semibold text-emerald-600"}
                />
                <MobileInfoRow label="Advance" value={formatCurrency(Number(v.accountSummary?.availableAdvance ?? 0))} valueClassName="font-semibold text-amber-700" />
              </div>
              <div className="mt-4 flex justify-end">
                <div className="relative">
                  <button
                    aria-expanded={openActionId === v.id}
                    aria-label={`Open actions menu for ${v.name}`}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50"
                    onClick={() => setOpenActionId((current) => (current === v.id ? null : v.id))}
                    type="button"
                  >
                    <MoreVertical className="h-4 w-4" />
                  </button>
                  {openActionId === v.id ? (
                    <div className="absolute right-0 top-[calc(100%+8px)] z-30 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                      <Link className="flex min-h-11 items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50" href={`/dashboard/vendors/${v.id}`} onClick={() => setOpenActionId(null)}>
                        <UserRound className="h-4 w-4 text-slate-500" />
                        <span>Open Account</span>
                      </Link>
                      <button
                        className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                        onClick={() => {
                          setOpenActionId(null);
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
                        <Pencil className="h-4 w-4 text-slate-500" />
                        <span>Edit</span>
                      </button>
                      <button
                        className="flex min-h-11 w-full items-center gap-2 border-t border-slate-100 px-3 py-2 text-left text-sm font-semibold text-rose-600 hover:bg-rose-50"
                        disabled={disableVendor.isPending}
                        onClick={async () => {
                          setOpenActionId(null);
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
                        <Ban className="h-4 w-4" />
                        <span>{disableVendor.isPending ? "Disabling..." : "Disable"}</span>
                      </button>
                    </div>
                  ) : null}
                </div>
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

function MobileInfoRow({ label, value, valueClassName = "text-slate-700" }: { label: string; value: string; valueClassName?: string }) {
  return (
    <div className="grid grid-cols-[88px_minmax(0,1fr)] items-start gap-3">
      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</span>
      <span className={`min-w-0 break-words text-right ${valueClassName}`}>{value}</span>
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
          
          {!includeStatus ? (
            <div className="md:col-span-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">Opening Balance (Optional)</h4>
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">Opening Amount (₹)</label>
                  <input type="number" step="0.01" min="0" placeholder="0.00" {...form.register("openingAmount", { valueAsNumber: true })} />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">Type</label>
                  <select {...form.register("openingType")}>
                    <option value="WE_OWE">We Owe Vendor</option>
                    <option value="ADVANCE">Vendor Advance</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">As of Date</label>
                  <input type="date" {...form.register("asOfDate")} />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">Opening Remarks</label>
                  <input placeholder="Remarks (e.g. Prior system balance)" {...form.register("openingRemarks")} />
                </div>
              </div>
            </div>
          ) : null}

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
