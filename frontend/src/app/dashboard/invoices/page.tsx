"use client";

import Link from "next/link";
import { useState } from "react";
import { FileText, IndianRupee, RotateCcw, Search } from "lucide-react";
import { CardSkeleton, TableSkeleton } from "@/components/ui/loading";
import { EmptyState, RetryState } from "@/components/feedback";
import { useInvoiceList } from "@/modules/sales/hooks";
import { useAuthStore } from "@/store/auth.store";

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const numberFormatter = new Intl.NumberFormat("en-IN");

const formatInvoiceType = (value: string) => (value === "NON_GST" ? "Non-GST" : value);

export default function InvoicesPage() {
  const [search, setSearch] = useState("");
  const [invoiceType, setInvoiceType] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const activePlantId = useAuthStore((s) => s.activePlantId);
  const roleName = useAuthStore((s) => s.user?.role?.name);
  const canManageProfile = roleName === "Owner" || roleName === "Manager";

  const invoices = useInvoiceList({
    plantId: activePlantId || undefined,
    search: search || undefined,
    invoiceType: (invoiceType || undefined) as any,
    dateFrom: fromDate ? new Date(`${fromDate}T00:00:00.000Z`).toISOString() : undefined,
    dateTo: toDate ? new Date(`${toDate}T23:59:59.999Z`).toISOString() : undefined,
    page,
    pageSize: 20
  });

  const rows = invoices.data?.rows ?? [];
  const currentPage = invoices.data?.page ?? page;
  const currentPageSize = invoices.data?.pageSize ?? 20;
  const currentTotal = invoices.data?.total ?? rows.length;
  const summary = invoices.data?.summary;
  const totalInvoices = summary?.invoiceRecords ?? currentTotal;
  const totalValue = Number(summary?.totalInvoiced ?? 0);
  const totalCollected = Number(summary?.collected ?? 0);
  const totalOutstanding = Number(summary?.outstanding ?? 0);

  const resetFilters = () => {
    setSearch("");
    setInvoiceType("");
    setFromDate("");
    setToDate("");
    setPage(1);
  };

  if (invoices.isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
        <TableSkeleton rows={8} columns={6} />
      </div>
    );
  }

  if (invoices.error) {
    return <RetryState message="Unable to load invoices." onRetry={() => void invoices.refetch()} />;
  }

  return (
    <div className="space-y-6 pb-24 md:pb-4">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold text-slate-900">Invoices</h1>
          <p className="text-sm text-slate-600">Customer invoices and payment status for the full filtered result set.</p>
        </div>
        {canManageProfile ? (
          <Link href="/dashboard/sales/invoice-profile" className="inline-flex self-start rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-[#1D4ED8] hover:bg-slate-50">
            Business & Invoice Profile
          </Link>
        ) : null}
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard icon={<FileText className="h-6 w-6" />} label="Total Invoices" value={numberFormatter.format(totalInvoices)} tone="blue" />
        <MetricCard icon={<IndianRupee className="h-6 w-6" />} label="Total Invoiced" value={currencyFormatter.format(totalValue)} tone="slate" />
        <MetricCard icon={<IndianRupee className="h-6 w-6" />} label="Collected" value={currencyFormatter.format(totalCollected)} tone="emerald" />
        <MetricCard icon={<IndianRupee className="h-6 w-6" />} label="Outstanding" value={currencyFormatter.format(totalOutstanding)} tone="amber" />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(180px,0.85fr)_minmax(160px,0.8fr)_minmax(160px,0.8fr)_auto]">
          <label className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              placeholder="Search invoice or customer..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-300 py-2 pl-10 pr-3 text-sm"
            />
          </label>

          <select
            value={invoiceType}
            onChange={(e) => {
              setInvoiceType(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">Invoice Type</option>
            <option value="GST">GST</option>
            <option value="NON_GST">Non-GST</option>
          </select>

          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />

          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />

          <button
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-[#1D4ED8] hover:bg-slate-50"
            onClick={resetFilters}
            type="button"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </button>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {rows.length ? (
          <>
            <div className="md:hidden">
              {rows.map((row: any) => (
                <div key={row.id} className="border-b border-slate-100 p-4 last:border-b-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/dashboard/invoices/${row.saleId}`} className="truncate text-base font-semibold text-slate-900 hover:text-[#1D4ED8]">{row.invoiceNumber}</Link>
                      <p className="mt-1 text-sm text-slate-600">{row.customerName}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                      {formatInvoiceType(row.invoiceType)}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                      <p className="text-xs text-slate-500">Invoice Date</p>
                      <p className="mt-1 text-sm font-medium text-slate-900">{new Date(row.salesDate).toLocaleDateString("en-IN")}</p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                      <p className="text-xs text-slate-500">Total Amount</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">{currencyFormatter.format(Number(row.totalAmount ?? 0))}</p>
                    </div>
                  </div>

                  <Link
                    className="mt-3 inline-flex rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-medium text-[#1D4ED8] hover:bg-slate-50"
                    href={`/dashboard/invoices/${row.saleId}`}
                  >
                    View Invoice
                  </Link>
                </div>
              ))}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full table-fixed text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-left text-slate-700">
                  <tr>
                    <th className="w-[22%] px-5 py-4 font-semibold">Invoice Number</th>
                    <th className="w-[18%] px-5 py-4 font-semibold">Customer</th>
                    <th className="w-[16%] px-5 py-4 font-semibold">Invoice Date</th>
                    <th className="w-[16%] px-5 py-4 font-semibold">Tax Type</th>
                    <th className="w-[16%] px-5 py-4 font-semibold">Total Amount</th>
                    <th className="w-[12%] px-5 py-4 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row: any) => (
                    <tr key={row.id} className="border-b border-slate-100 last:border-b-0">
                      <td className="px-5 py-4 font-semibold text-slate-900"><Link href={`/dashboard/invoices/${row.saleId}`} className="hover:text-[#1D4ED8]">{row.invoiceNumber}</Link></td>
                      <td className="px-5 py-4 text-slate-700">{row.customerName}</td>
                      <td className="px-5 py-4 text-slate-700">{new Date(row.salesDate).toLocaleDateString("en-IN")}</td>
                      <td className="px-5 py-4">
                        <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                          {formatInvoiceType(row.invoiceType)}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-medium text-slate-900">{currencyFormatter.format(Number(row.totalAmount ?? 0))}</td>
                      <td className="px-5 py-4">
                        <Link className="inline-flex rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-medium text-[#1D4ED8] hover:bg-slate-50" href={`/dashboard/invoices/${row.saleId}`}>
                          View Invoice
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between md:px-5">
              <p className="text-sm text-slate-600">
                Showing {rows.length ? (currentPage - 1) * currentPageSize + 1 : 0} to{" "}
                {(currentPage - 1) * currentPageSize + rows.length} of {currentTotal} invoices
              </p>
              <div className="flex items-center gap-2 self-end">
                <button
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm disabled:opacity-50"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  Previous
                </button>
                <span className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-sm font-semibold text-white">{currentPage}</span>
                <button
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm disabled:opacity-50"
                  disabled={!invoices.data || currentPage * currentPageSize >= currentTotal}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="p-4">
            <EmptyState title="No invoices found" description="Try changing filters or create a new sale." />
          </div>
        )}
      </section>
    </div>
  );
}

function MetricCard({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone: "blue" | "slate" | "emerald" | "amber" }) {
  const tones = {
    blue: "bg-blue-50 text-blue-700",
    slate: "bg-slate-100 text-slate-700",
    emerald: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700"
  } as const;
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
      <div className={`rounded-xl p-3 ${tones[tone]}`}>{icon}</div>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
        <p className="mt-1 truncate text-xl font-semibold text-slate-900">{value}</p>
      </div>
    </div>
  );
}
