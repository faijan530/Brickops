"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { LayoutGrid, Table as TableIcon } from "lucide-react";
import { EmptyState } from "@/components/dashboard/widgets/EmptyState";
import { ErrorState, RetryState } from "@/components/feedback";
import { ButtonLoader, CardSkeleton, TableSkeleton } from "@/components/ui/loading";
import { useCreateCustomer } from "@/modules/master-data/hooks";
import { useCustomerOutstanding, useDownloadCustomerOutstandingPdf } from "@/modules/customer/hooks";
import { errorMapper } from "@/utils/error";

type CustomerFilters = {
  search: string;
  salesDateFrom: string;
  salesDateTo: string;
  paymentStatus: "" | "DUE" | "PAID";
};

const EMPTY_FILTERS: CustomerFilters = {
  search: "",
  salesDateFrom: "",
  salesDateTo: "",
  paymentStatus: ""
};

export default function CustomersPage() {
  const [filters, setFilters] = useState<CustomerFilters>(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<CustomerFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [viewMode, setViewMode] = useState<"CARD" | "TABLE">("TABLE");

  useEffect(() => {
    if (typeof window === "undefined") return;

    const media = window.matchMedia?.("(max-width: 767px)");
    if (!media) {
      setViewMode(window.innerWidth < 768 ? "CARD" : "TABLE");
      return;
    }

    const syncViewMode = () => {
      setViewMode(media.matches ? "CARD" : "TABLE");
    };

    syncViewMode();

    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", syncViewMode);
      return () => media.removeEventListener("change", syncViewMode);
    }

    media.addListener(syncViewMode);
    return () => media.removeListener(syncViewMode);
  }, []);

  const [openForm, setOpenForm] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    mobile: "",
    gstin: "",
    district: "",
    state: "",
    address: "",
    deliveryNotes: "",
    transportNotes: "",
    creditLimit: "",
    notes: "",
    openingAmount: "",
    openingType: "CUSTOMER_OWES" as "CUSTOMER_OWES" | "ADVANCE",
    asOfDate: "",
    openingRemarks: ""
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ mobile?: string; gstin?: string }>({});

  const createCustomer = useCreateCustomer();
  const downloadPdf = useDownloadCustomerOutstandingPdf();

  const dateRangeError =
    filters.salesDateFrom && filters.salesDateTo && filters.salesDateFrom > filters.salesDateTo ? "From Date must be on or before To Date." : "";

  useEffect(() => {
    if (!dateRangeError) setAppliedFilters(filters);
  }, [dateRangeError, filters]);

  const queryParams = useMemo(
    () => ({
      search: appliedFilters.search || undefined,
      salesDateFrom: appliedFilters.salesDateFrom ? new Date(`${appliedFilters.salesDateFrom}T00:00:00.000Z`).toISOString() : undefined,
      salesDateTo: appliedFilters.salesDateTo ? new Date(`${appliedFilters.salesDateTo}T23:59:59.999Z`).toISOString() : undefined,
      paymentStatus: appliedFilters.paymentStatus || undefined,
      page,
      pageSize
    }),
    [appliedFilters, page]
  );

  const receivables = useCustomerOutstanding(queryParams);
  const rows = receivables.data?.rows ?? [];
  const stats = receivables.data?.summary ?? { totalCustomers: 0, totalBilling: 0, totalReceived: 0, totalOutstanding: 0 };
  const totalPages = Math.max(1, Math.ceil((receivables.data?.total ?? 0) / (receivables.data?.pageSize ?? pageSize)));

  const exportParams = useMemo(
    () => ({
      search: appliedFilters.search || undefined,
      salesDateFrom: appliedFilters.salesDateFrom ? new Date(`${appliedFilters.salesDateFrom}T00:00:00.000Z`).toISOString() : undefined,
      salesDateTo: appliedFilters.salesDateTo ? new Date(`${appliedFilters.salesDateTo}T23:59:59.999Z`).toISOString() : undefined,
      paymentStatus: appliedFilters.paymentStatus || undefined
    }),
    [appliedFilters]
  );

  const handleDownloadPdf = async () => {
    setExportError(null);
    try {
      const result = await downloadPdf.mutateAsync(exportParams);
      const url = URL.createObjectURL(result.blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = result.fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      setExportError(errorMapper(error).userMessage || "Unable to export customer outstanding report.");
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    try {
      const openingAmountNum = Number(form.openingAmount || 0);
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
        idempotencyKey: crypto.randomUUID(),
        ...(openingAmountNum > 0
          ? {
              openingBalance: {
                amount: openingAmountNum,
                balanceType: form.openingType,
                asOfDate: form.asOfDate ? new Date(`${form.asOfDate}T00:00:00.000Z`).toISOString() : undefined,
                remarks: form.openingRemarks || undefined
              }
            }
          : {})
      });
      setForm({
        name: "",
        mobile: "",
        gstin: "",
        district: "",
        state: "",
        address: "",
        deliveryNotes: "",
        transportNotes: "",
        creditLimit: "",
        notes: "",
        openingAmount: "",
        openingType: "CUSTOMER_OWES",
        asOfDate: "",
        openingRemarks: ""
      });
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

  if (receivables.isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
        <TableSkeleton rows={6} columns={9} />
      </div>
    );
  }

  if (receivables.error) return <RetryState message="Unable to load customer receivables right now. Please refresh the page and try again." onRetry={() => void receivables.refetch()} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-3xl font-semibold tracking-tight text-[#0F172A] md:text-4xl">Customers</h2>
          <p className="text-sm text-slate-600">Manage buyers, billing details and due records.</p>
        </div>
        <button className="onboard-btn-primary px-5" onClick={() => { setOpenForm(true); setFormError(null); setFieldErrors({}); }} type="button">+ Add Customer</button>
      </div>

      {exportError ? <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{exportError}</div> : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-2 2xl:grid-cols-4">
        <StatCard
          label="Total Customers"
          value={String(stats.totalCustomers)}
          note="Filtered customers"
          accentColor="bg-purple-600"
          valueClassName="text-purple-950 font-bold"
          bgClass="bg-purple-50/25"
        />
        <StatCard
          label="Total Billing"
          value={formatMoney(stats.totalBilling)}
          note="Filtered billed amount"
          accentColor="bg-blue-600"
          valueClassName="text-slate-900 font-mono"
          bgClass="bg-blue-50/20"
        />
        <StatCard
          label="Total Received"
          value={formatMoney(stats.totalReceived)}
          note="Filtered collected amount"
          accentColor="bg-emerald-600"
          valueClassName="text-emerald-700 font-mono"
          bgClass="bg-emerald-50/30"
        />
        <StatCard
          label="Total Due"
          value={formatMoney(stats.totalOutstanding)}
          note="Filtered due amount"
          accentColor="bg-rose-600"
          valueClassName="text-rose-600 font-mono"
          bgClass="bg-rose-50/30"
        />
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Filter Customers & Receivables
          </span>
          <div className="w-full sm:w-auto h-10 p-1 bg-slate-100/90 rounded-xl border border-slate-200 flex items-center flex-shrink-0">
            <button
              type="button"
              onClick={() => setViewMode("CARD")}
              className={`flex-1 sm:flex-initial h-full px-4 text-xs font-bold rounded-lg transition inline-flex items-center justify-center gap-1.5 ${
                viewMode === "CARD"
                  ? "bg-white text-[#7A1F2B] shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("TABLE")}
              className={`flex-1 sm:flex-initial h-full px-4 text-xs font-bold rounded-lg transition inline-flex items-center justify-center gap-1.5 ${
                viewMode === "TABLE"
                  ? "bg-white text-[#7A1F2B] shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <TableIcon className="h-3.5 w-3.5" />
              <span>Table</span>
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
          <label className="min-w-0 text-sm text-slate-600">
            <span className="mb-1 block font-medium">Customer Search</span>
            <input
              className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="Search by name / mobile"
              value={filters.search}
              onChange={(e) => {
                setFilters((current) => ({ ...current, search: e.target.value }));
                setPage(1);
              }}
            />
          </label>
          <label className="min-w-0 text-sm text-slate-600">
            <span className="mb-1 block font-medium">From Date</span>
            <input
              className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              type="date"
              value={filters.salesDateFrom}
              onChange={(e) => {
                setFilters((current) => ({ ...current, salesDateFrom: e.target.value }));
                setPage(1);
              }}
            />
          </label>
          <label className="min-w-0 text-sm text-slate-600">
            <span className="mb-1 block font-medium">To Date</span>
            <input
              className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              type="date"
              value={filters.salesDateTo}
              onChange={(e) => {
                setFilters((current) => ({ ...current, salesDateTo: e.target.value }));
                setPage(1);
              }}
            />
          </label>
          <label className="min-w-0 text-sm text-slate-600">
            <span className="mb-1 block font-medium">Payment Status</span>
            <select
              className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              value={filters.paymentStatus}
              onChange={(e) => {
                setFilters((current) => ({ ...current, paymentStatus: e.target.value as CustomerFilters["paymentStatus"] }));
                setPage(1);
              }}
            >
              <option value="">All</option>
              <option value="DUE">Due</option>
              <option value="PAID">Paid</option>
            </select>
          </label>
          <div className="flex items-end">
            <button
              className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 transition"
              onClick={() => {
                setFilters(EMPTY_FILTERS);
                setAppliedFilters(EMPTY_FILTERS);
                setPage(1);
              }}
              type="button"
            >
              Reset
            </button>
          </div>
          <div className="flex items-end">
            <ButtonLoader
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 disabled:cursor-not-allowed disabled:opacity-50 hover:bg-slate-50 transition"
              isLoading={downloadPdf.isPending}
              loadingText="Preparing PDF..."
              disabled={stats.totalCustomers === 0}
              onClick={handleDownloadPdf}
              tone="neutral"
            >
              Download PDF
            </ButtonLoader>
          </div>
        </div>
        {dateRangeError ? <p className="mt-3 text-sm text-rose-600">{dateRangeError}</p> : null}
      </section>

      {rows.length === 0 ? (
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm">
          <EmptyState title="No customers found for the selected filters." description="Try changing the filters to see customer receivables." />
        </div>
      ) : viewMode === "CARD" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rows.map((row, index) => {
            const rowNumber = ((receivables.data?.page ?? page) - 1) * (receivables.data?.pageSize ?? pageSize) + index + 1;
            const isPaid = row.status === "PAID";
            return (
              <div
                key={row.customerId}
                className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4.5 pl-6 shadow-sm hover:shadow-md transition space-y-3.5"
              >
                <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${isPaid ? "bg-emerald-600" : "bg-rose-600"}`} />
                {/* Header */}
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-400">#{rowNumber}</span>
                      <h3 className="font-bold text-slate-900 text-base">{row.customerName}</h3>
                    </div>
                    {row.customerMobile ? (
                      <p className="text-xs font-medium text-slate-500 mt-0.5">{row.customerMobile}</p>
                    ) : null}
                  </div>
                  <StatusBadge status={row.status} />
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-2 gap-2.5 text-xs md:grid-cols-3">
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <span className="text-slate-400 text-[11px] block font-medium">District</span>
                    <span className="font-semibold text-slate-800 mt-0.5 block">{row.district || "-"}</span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <span className="text-slate-400 text-[11px] block font-medium">Last Sale</span>
                    <span className="font-semibold text-slate-800 mt-0.5 block">
                      {row.lastSaleDate ? new Date(row.lastSaleDate).toLocaleDateString() : "-"}
                    </span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <span className="text-slate-400 text-[11px] block font-medium">Billing</span>
                    <span className="font-semibold text-slate-900 mt-0.5 block">{formatMoney(row.totalBilling)}</span>
                  </div>
                  <div className="bg-emerald-50/50 p-2.5 rounded-xl border border-emerald-100">
                    <span className="text-emerald-700 text-[11px] block font-medium">Received</span>
                    <span className="font-bold text-emerald-700 mt-0.5 block">{formatMoney(row.totalReceived)}</span>
                  </div>
                  <div className="bg-amber-50/60 p-2.5 rounded-xl border border-amber-100">
                    <span className="text-amber-700 text-[11px] block font-medium">Advance</span>
                    <span className="font-bold text-amber-700 mt-0.5 block">{formatMoney(row.availableAdvance ?? 0)}</span>
                  </div>
                </div>

                {/* Total Due & Footer */}
                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-slate-400 block font-medium">Total Due</span>
                    <span className={`font-bold text-sm ${outstandingTone(row.totalOutstanding)}`}>
                      {formatMoney(row.totalOutstanding)}
                    </span>
                  </div>
                  <Link
                    href={`/dashboard/customers/${row.customerId}/statement`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#7A1F2B] hover:text-[#5F1620] hover:underline"
                  >
                    <span>View Statement</span>
                    <span aria-hidden="true">&rarr;</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <div className="min-w-[1020px]">
              <div className="grid grid-cols-[0.5fr_1.5fr_1fr_1fr_1fr_1fr_1fr_1fr_1fr_0.9fr_auto] gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
                <span>#</span>
                <span>Customer</span>
                <span>Mobile</span>
                <span>District</span>
                <span className="text-right">Billing</span>
                <span className="text-right">Received</span>
                <span className="text-right">Total Due</span>
                <span className="text-right">Advance</span>
                <span>Last Sale</span>
                <span className="text-center">Status</span>
                <span className="text-center">Action</span>
              </div>

              {rows.map((row, index) => {
                const rowNumber = ((receivables.data?.page ?? page) - 1) * (receivables.data?.pageSize ?? pageSize) + index + 1;
                return (
                  <div key={row.customerId} className="border-b border-slate-100 px-4 py-3 hover:bg-slate-50/70 transition last:border-b-0">
                    <div className="grid grid-cols-[0.5fr_1.5fr_1fr_1fr_1fr_1fr_1fr_1fr_1fr_0.9fr_auto] items-center gap-3 text-sm">
                      <span className="text-slate-400 font-bold">{rowNumber}</span>
                      <span className="font-semibold text-slate-800">{row.customerName}</span>
                      <span className="text-slate-600">{row.customerMobile || "-"}</span>
                      <span className="text-slate-600">{row.district || "-"}</span>
                      <span className="text-right font-semibold text-slate-900">{formatMoney(row.totalBilling)}</span>
                      <span className="text-right font-semibold text-emerald-700">{formatMoney(row.totalReceived)}</span>
                      <span className={`text-right font-semibold ${outstandingTone(row.totalOutstanding)}`}>{formatMoney(row.totalOutstanding)}</span>
                      <span className="text-right font-semibold text-amber-700">{formatMoney(row.availableAdvance ?? 0)}</span>
                      <span className="text-slate-600">{row.lastSaleDate ? new Date(row.lastSaleDate).toLocaleDateString() : "-"}</span>
                      <div className="flex justify-center"><StatusBadge status={row.status} /></div>
                      <div className="flex justify-center">
                        <Link className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-[#7A1F2B] hover:bg-slate-50 transition" href={`/dashboard/customers/${row.customerId}/statement`}>
                          View
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <div className="flex items-center justify-end gap-2">
        <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</button>
        <span className="text-sm text-slate-600">Page {receivables.data?.page ?? page} of {totalPages}</span>
        <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50" disabled={!receivables.data || receivables.data.page * receivables.data.pageSize >= receivables.data.total} onClick={() => setPage((p) => p + 1)}>Next</button>
      </div>

      {openForm ? (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/45 p-4" onClick={() => setOpenForm(false)}>
          <div
            className="mx-auto my-4 flex w-full max-w-3xl max-h-[calc(100vh-2rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex-shrink-0 flex items-center justify-between">
              <div>
                <h3 className="text-2xl font-semibold text-[#0F172A]">Add Customer</h3>
                <p className="text-sm text-slate-600">Create a buyer record for billing and sales workflows.</p>
              </div>
              <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" onClick={() => setOpenForm(false)} type="button">Close</button>
            </div>

            <form className="grid flex-1 gap-3 overflow-y-auto pr-1 md:grid-cols-2" onSubmit={submit}>
              {formError ? <div className="md:col-span-2"><ErrorState message={formError} /></div> : null}
              <input placeholder="Customer Name" required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
              <input placeholder="Mobile" value={form.mobile} onChange={(e) => setForm((p) => ({ ...p, mobile: e.target.value }))} />
              {fieldErrors.mobile ? <p className="md:col-span-2 -mt-2 text-xs text-rose-600">{fieldErrors.mobile}</p> : null}
              <input placeholder="GSTIN" value={form.gstin} onChange={(e) => setForm((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))} />
              {fieldErrors.gstin ? <p className="md:col-span-2 -mt-2 text-xs text-rose-600">{fieldErrors.gstin}</p> : null}
              <input placeholder="District" value={form.district} onChange={(e) => setForm((p) => ({ ...p, district: e.target.value }))} />
              <input placeholder="State" value={form.state} onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))} />
              <input placeholder="Address" value={form.address} onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))} />

              <div className="md:col-span-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">Opening Balance (Optional)</h4>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">Opening Amount (₹)</label>
                    <input
                      className="min-h-10 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      value={form.openingAmount}
                      onChange={(e) => setForm((p) => ({ ...p, openingAmount: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">Balance Type</label>
                    <select
                      className="min-h-10 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
                      value={form.openingType}
                      onChange={(e) => setForm((p) => ({ ...p, openingType: e.target.value as "CUSTOMER_OWES" | "ADVANCE" }))}
                    >
                      <option value="CUSTOMER_OWES">Customer Owes Us (Receivable)</option>
                      <option value="ADVANCE">Customer Advance (Available Advance)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">As of Date</label>
                    <input
                      className="min-h-10 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
                      type="date"
                      value={form.asOfDate}
                      onChange={(e) => setForm((p) => ({ ...p, asOfDate: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">Opening Remarks</label>
                    <input
                      className="min-h-10 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      placeholder="Remarks (e.g. Prior ledger balance)"
                      value={form.openingRemarks}
                      onChange={(e) => setForm((p) => ({ ...p, openingRemarks: e.target.value }))}
                    />
                  </div>
                </div>
              </div>

              <div className="md:col-span-2 flex justify-end gap-2 pt-1 pb-1">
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

function StatCard({
  label,
  value,
  note,
  accentColor = "",
  valueClassName = "text-[#0F172A]",
  bgClass = "bg-white"
}: {
  label: string;
  value: string;
  note: string;
  accentColor?: string;
  valueClassName?: string;
  bgClass?: string;
}) {
  return (
    <div className={`relative min-h-[132px] overflow-hidden rounded-2xl border border-slate-200 ${bgClass} p-5 pl-6 shadow-sm transition hover:shadow-md`}>
      {accentColor ? <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${accentColor}`} /> : null}
      <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">{label}</p>
      <p className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${valueClassName}`}>{value}</p>
      <p className="text-xs text-slate-500 font-medium">{note}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: "DUE" | "PAID" }) {
  return (
    <span className={`inline-flex h-7 items-center rounded-full px-2 text-xs font-semibold ${status === "PAID" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
      {status === "PAID" ? "Paid" : "Due"}
    </span>
  );
}

function Detail({ label, value, valueClassName = "text-slate-900" }: { label: string; value: string; valueClassName?: string }) {
  return (
    <div>
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`break-words text-sm ${valueClassName}`}>{value}</p>
    </div>
  );
}

function outstandingTone(amount: string | number) {
  const value = Number(amount ?? 0);
  if (!Number.isFinite(value) || value <= 0) return "text-emerald-700";
  if (value < 50000) return "text-amber-700";
  return "text-rose-700";
}

function formatMoney(amount: string | number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(amount ?? 0));
}
