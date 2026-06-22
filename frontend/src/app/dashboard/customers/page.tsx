"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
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
  const [openForm, setOpenForm] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", mobile: "", gstin: "", district: "", state: "", address: "", deliveryNotes: "", transportNotes: "", creditLimit: "", notes: "" });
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
          <p className="text-sm text-slate-600">Manage buyers, billing details and outstanding records.</p>
        </div>
        <button className="onboard-btn-primary px-5" onClick={() => { setOpenForm(true); setFormError(null); setFieldErrors({}); }} type="button">+ Add Customer</button>
      </div>

      {exportError ? <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{exportError}</div> : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Customers" value={String(stats.totalCustomers)} note="Filtered customers" />
        <StatCard label="Total Billing" value={formatMoney(stats.totalBilling)} note="Filtered billed amount" />
        <StatCard label="Total Received" value={formatMoney(stats.totalReceived)} note="Filtered collected amount" />
        <StatCard label="Total Outstanding" value={formatMoney(stats.totalOutstanding)} note="Filtered outstanding amount" />
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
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
              className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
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

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="hidden grid-cols-[0.5fr_1.5fr_1fr_1fr_1fr_1fr_1fr_1fr_0.9fr_auto] gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 md:grid">
          <span>#</span>
          <span>Customer</span>
          <span>Mobile</span>
          <span>District</span>
          <span className="text-right">Billing</span>
          <span className="text-right">Received</span>
          <span className="text-right">Outstanding</span>
          <span>Last Sale</span>
          <span className="text-center">Status</span>
          <span className="text-center">Action</span>
        </div>

        {rows.length ? rows.map((row, index) => {
          const rowNumber = ((receivables.data?.page ?? page) - 1) * (receivables.data?.pageSize ?? pageSize) + index + 1;
          return (
            <div key={row.customerId} className="border-b border-slate-100 px-4 py-3">
              <div className="space-y-3 md:hidden">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500">#{rowNumber}</p>
                    <p className="font-semibold text-slate-800">{row.customerName}</p>
                    <p className="text-xs text-slate-500">{row.customerMobile}</p>
                  </div>
                  <StatusBadge status={row.status} />
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <Detail label="District" value={row.district} />
                  <Detail label="Last Sale" value={row.lastSaleDate ? new Date(row.lastSaleDate).toLocaleDateString() : "-"} />
                  <Detail label="Billing" value={formatMoney(row.totalBilling)} />
                  <Detail label="Received" value={formatMoney(row.totalReceived)} valueClassName="font-semibold text-emerald-700" />
                  <Detail label="Outstanding" value={formatMoney(row.totalOutstanding)} valueClassName={`font-semibold ${outstandingTone(row.totalOutstanding)}`} />
                </div>
                <div className="flex justify-end">
                  <Link className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium" href={`/dashboard/customers/${row.customerId}/statement`}>View</Link>
                </div>
              </div>
              <div className="hidden grid-cols-[0.5fr_1.5fr_1fr_1fr_1fr_1fr_1fr_1fr_0.9fr_auto] items-center gap-3 text-sm md:grid">
                <span>{rowNumber}</span>
                <span className="font-semibold text-slate-800">{row.customerName}</span>
                <span>{row.customerMobile}</span>
                <span>{row.district}</span>
                <span className="text-right font-semibold text-slate-900">{formatMoney(row.totalBilling)}</span>
                <span className="text-right font-semibold text-emerald-700">{formatMoney(row.totalReceived)}</span>
                <span className={`text-right font-semibold ${outstandingTone(row.totalOutstanding)}`}>{formatMoney(row.totalOutstanding)}</span>
                <span>{row.lastSaleDate ? new Date(row.lastSaleDate).toLocaleDateString() : "-"}</span>
                <div className="flex justify-center"><StatusBadge status={row.status} /></div>
                <div className="flex justify-center">
                  <Link className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-medium" href={`/dashboard/customers/${row.customerId}/statement`}>View</Link>
                </div>
              </div>
            </div>
          );
        }) : (
          <div className="p-4">
            <EmptyState title="No customers found for the selected filters." description="Try changing the filters to see customer receivables." />
          </div>
        )}
      </section>

      <div className="flex items-center justify-end gap-2">
        <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</button>
        <span className="text-sm text-slate-600">Page {receivables.data?.page ?? page} of {totalPages}</span>
        <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50" disabled={!receivables.data || receivables.data.page * receivables.data.pageSize >= receivables.data.total} onClick={() => setPage((p) => p + 1)}>Next</button>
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
              {fieldErrors.mobile ? <p className="md:col-span-2 -mt-2 text-xs text-rose-600">{fieldErrors.mobile}</p> : null}
              <input placeholder="GSTIN" value={form.gstin} onChange={(e) => setForm((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))} />
              {fieldErrors.gstin ? <p className="md:col-span-2 -mt-2 text-xs text-rose-600">{fieldErrors.gstin}</p> : null}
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
