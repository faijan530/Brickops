"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Download, RotateCcw, Wallet, ReceiptText, Tag, CreditCard } from "lucide-react";
import { EmptyState, ErrorState } from "@/components/feedback";
import { TableSkeleton } from "@/components/ui/loading";
import { PageBackLink } from "@/components/dashboard/navigation/PageBackLink";
import { usePlants } from "@/modules/auth/hooks";
import { useExpenses } from "@/modules/expense/hooks";
import { ExpensePaymentMethod } from "@/modules/expense/api";
import { useExpenseCategories } from "@/modules/master-data/hooks";
import { useAuthStore } from "@/store/auth.store";
import { getErrorMessage } from "@/utils/error";

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const dateTimeFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true
});

const formatPaymentMethod = (value?: string | null) => {
  if (!value) return "-";
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
};

const formatDateTime = (value?: string | null) => {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "-" : dateTimeFormatter.format(date);
};

const formatDate = (value?: string | null) => {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const formatStatus = (value?: string | null) => (value === "ACTIVE" ? "Active" : value === "CANCELLED" ? "Cancelled" : "-");

const getDescription = (row: { paymentNotes?: string | null; notes?: string | null }) => row.paymentNotes?.trim() || row.notes?.trim() || "-";

type ViewReportBy = "expense-details";

export default function ExpenseReportsPage() {
  const activePlantId = useAuthStore((state) => state.activePlantId);
  const plants = usePlants().data ?? [];
  const categories = useExpenseCategories().data ?? [];
  const [generatedAt] = useState(() => new Date());
  const [viewBy, setViewBy] = useState<ViewReportBy>("expense-details");
  const [plantId, setPlantId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (plantId || !plants.length) return;
    const nextPlantId = activePlantId && plants.some((plant) => plant.id === activePlantId)
      ? activePlantId
      : plants.find((plant) => plant.isDefault)?.id ?? plants[0]?.id ?? "";
    if (nextPlantId) {
      setPlantId(nextPlantId);
    }
  }, [activePlantId, plantId, plants]);

  const expenseFilters = useMemo(
    () => ({
      plantId: plantId || undefined,
      categoryId: categoryId || undefined,
      paymentMethod: (paymentMethod || undefined) as ExpensePaymentMethod | undefined,
      expenseDateFrom: dateFrom ? new Date(`${dateFrom}T00:00:00.000Z`).toISOString() : undefined,
      expenseDateTo: dateTo ? new Date(`${dateTo}T23:59:59.999Z`).toISOString() : undefined,
      page,
      pageSize: 10
    }),
    [categoryId, dateFrom, dateTo, page, paymentMethod, plantId]
  );

  const expenseQuery = useExpenses(expenseFilters);
  const summaryQuery = useExpenses({
    ...expenseFilters,
    page: 1,
    pageSize: 500
  });

  const rows = expenseQuery.data?.rows ?? [];
  const total = expenseQuery.data?.total ?? rows.length;
  const currentPage = expenseQuery.data?.page ?? page;
  const pageSize = expenseQuery.data?.pageSize ?? 10;

  const summary = useMemo(() => {
    const summaryRows = summaryQuery.data?.rows ?? [];
    const totalAmount = summaryRows.reduce((sum, row) => sum + Number(row.amount ?? 0), 0);
    const totalEntries = summaryQuery.data?.total ?? summaryRows.length;

    const categoryMap = new Map<string, number>();
    const paymentMap = new Map<string, number>();

    for (const row of summaryRows) {
      const amount = Number(row.amount ?? 0);
      const categoryName = row.category?.name ?? "Uncategorized";
      const paymentLabel = formatPaymentMethod(row.paymentMethod);
      categoryMap.set(categoryName, (categoryMap.get(categoryName) ?? 0) + amount);
      paymentMap.set(paymentLabel, (paymentMap.get(paymentLabel) ?? 0) + amount);
    }

    const topCategory = [...categoryMap.entries()].sort((a, b) => b[1] - a[1])[0];
    const topPaymentMethod = [...paymentMap.entries()].sort((a, b) => b[1] - a[1])[0];

    return {
      totalAmount,
      totalEntries,
      topCategoryName: topCategory?.[0] ?? "-",
      topCategoryAmount: topCategory?.[1] ?? 0,
      topPaymentMethodName: topPaymentMethod?.[0] ?? "-",
      topPaymentMethodAmount: topPaymentMethod?.[1] ?? 0
    };
  }, [summaryQuery.data]);

  const resetFilters = () => {
    const defaultPlantId =
      (activePlantId && plants.some((plant) => plant.id === activePlantId) ? activePlantId : undefined) ??
      plants.find((plant) => plant.isDefault)?.id ??
      plants[0]?.id ??
      "";
    setPlantId(defaultPlantId);
    setDateFrom("");
    setDateTo("");
    setCategoryId("");
    setPaymentMethod("");
    setPage(1);
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="space-y-4">
          <PageBackLink href="/dashboard/expenses" label="Back to Dashboard" />
          <header>
            <h1 className="text-3xl font-semibold text-slate-900">Expense Reports</h1>
            <p className="mt-1 text-sm text-slate-600">Detailed reports and analysis of expenses.</p>
          </header>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700"
        >
          <Download className="h-4 w-4" />
          Export
        </button>
      </div>

      {expenseQuery.error ? <ErrorState message={getErrorMessage(expenseQuery.error, "Unable to load expense report.")} /> : null}
      {expenseQuery.isCachedFallback ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Offline mode: showing cached report. Last synced at {expenseQuery.lastRecentSyncAt ? formatDateTime(expenseQuery.lastRecentSyncAt) : "unknown"}.
        </div>
      ) : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 xl:grid-cols-4">
          <label className="space-y-2">
            <span className="text-sm font-medium text-slate-700">Plant</span>
            <select
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              value={plantId}
              onChange={(e) => {
                setPlantId(e.target.value);
                setPage(1);
              }}
            >
              {plants.map((plant) => (
                <option key={plant.id} value={plant.id}>
                  {plant.name}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-2">
            <span className="text-sm font-medium text-slate-700">Date Range</span>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="date"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
              />
              <input
                type="date"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>

          <label className="space-y-2">
            <span className="text-sm font-medium text-slate-700">Category</span>
            <select
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-2">
            <span className="text-sm font-medium text-slate-700">Payment Method</span>
            <select
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              value={paymentMethod}
              onChange={(e) => {
                setPaymentMethod(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Payment Methods</option>
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="CHEQUE">Cheque</option>
            </select>
          </label>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <label className="space-y-2 lg:min-w-[340px]">
            <span className="text-sm font-medium text-slate-700">View Report By</span>
            <select className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" value={viewBy} onChange={(e) => setViewBy(e.target.value as ViewReportBy)}>
              <option value="expense-details">Expense Details</option>
            </select>
          </label>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-[#1D4ED8] hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Filters
          </button>
        </div>
      </section>

      {expenseQuery.isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <TableSkeleton columns={1} rows={1} />
            <TableSkeleton columns={1} rows={1} />
            <TableSkeleton columns={1} rows={1} />
            <TableSkeleton columns={1} rows={1} />
          </div>
          <TableSkeleton columns={7} rows={8} />
        </div>
      ) : (
        <>
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              icon={<Wallet className="h-7 w-7" />}
              iconTone="bg-blue-50 text-blue-700"
              label="Total Expense"
              value={currencyFormatter.format(summary.totalAmount)}
              meta={`${summary.totalEntries} ${summary.totalEntries === 1 ? "entry" : "entries"}`}
            />
            <SummaryCard
              icon={<ReceiptText className="h-7 w-7" />}
              iconTone="bg-emerald-50 text-emerald-700"
              label="Total Entries"
              value={String(summary.totalEntries)}
              meta="In selected range"
            />
            <SummaryCard
              icon={<Tag className="h-7 w-7" />}
              iconTone="bg-violet-50 text-violet-700"
              label="Top Category"
              value={summary.topCategoryName}
              meta={
                summary.totalAmount > 0 && summary.topCategoryAmount > 0
                  ? `${currencyFormatter.format(summary.topCategoryAmount)} (${Math.round((summary.topCategoryAmount / summary.totalAmount) * 100)}%)`
                  : "No category data"
              }
            />
            <SummaryCard
              icon={<CreditCard className="h-7 w-7" />}
              iconTone="bg-amber-50 text-amber-700"
              label="Top Payment Method"
              value={summary.topPaymentMethodName}
              meta={
                summary.totalAmount > 0 && summary.topPaymentMethodAmount > 0
                  ? `${currencyFormatter.format(summary.topPaymentMethodAmount)} (${Math.round((summary.topPaymentMethodAmount / summary.totalAmount) * 100)}%)`
                  : "No payment data"
              }
            />
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {!rows.length ? (
              <div className="p-4">
                <EmptyState title="No Report Data" description="No expense rows available for the selected filters." />
              </div>
            ) : (
              <>
                <div className="md:hidden">
                  {rows.map((row) => (
                    <article key={row.id} className="border-b border-slate-100 p-4 last:border-b-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900">{formatDate(row.expenseDate)}</p>
                          <p className="mt-1 text-sm text-slate-700">{row.category?.name ?? "-"}</p>
                          <p className="mt-1 text-sm text-slate-600">{getDescription(row)}</p>
                        </div>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${row.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                          {formatStatus(row.status)}
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <InfoChip label="Payment" value={formatPaymentMethod(row.paymentMethod)} />
                        <InfoChip label="Amount" value={currencyFormatter.format(Number(row.amount ?? 0))} />
                        <InfoChip label="Created By" value={row.createdByUser?.fullName ?? row.createdBy ?? "-"} />
                      </div>

                      <Link
                        href={`/dashboard/expenses/${row.id}`}
                        className="mt-3 inline-flex rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-medium text-[#1D4ED8] hover:bg-slate-50"
                      >
                        View
                      </Link>
                    </article>
                  ))}
                </div>

                <div className="hidden overflow-x-auto md:block">
                  <table className="min-w-full table-fixed text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-left text-slate-700">
                      <tr>
                        <th className="w-[12%] px-5 py-4 font-semibold">Date</th>
                        <th className="w-[14%] px-5 py-4 font-semibold">Category</th>
                        <th className="w-[26%] px-5 py-4 font-semibold">Description</th>
                        <th className="w-[16%] px-5 py-4 font-semibold">Payment Method</th>
                        <th className="w-[12%] px-5 py-4 font-semibold">Amount</th>
                        <th className="w-[12%] px-5 py-4 font-semibold">Created By</th>
                        <th className="w-[8%] px-5 py-4 font-semibold">View</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.id} className="border-b border-slate-100 last:border-b-0">
                          <td className="px-5 py-4 align-top text-slate-700">{formatDate(row.expenseDate)}</td>
                          <td className="px-5 py-4 align-top font-medium text-slate-900">{row.category?.name ?? "-"}</td>
                          <td className="px-5 py-4 align-top text-slate-700">{getDescription(row)}</td>
                          <td className="px-5 py-4 align-top text-slate-700">{formatPaymentMethod(row.paymentMethod)}</td>
                          <td className="px-5 py-4 align-top font-medium text-slate-900">{currencyFormatter.format(Number(row.amount ?? 0))}</td>
                          <td className="px-5 py-4 align-top text-slate-700">{row.createdByUser?.fullName ?? row.createdBy ?? "-"}</td>
                          <td className="px-5 py-4 align-top">
                            <Link href={`/dashboard/expenses/${row.id}`} className="inline-flex rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-medium text-[#1D4ED8] hover:bg-slate-50">
                              View
                            </Link>
                          </td>
                        </tr>
                      ))}

                      <tr className="bg-slate-50">
                        <td className="px-5 py-4 font-semibold text-slate-900">Total</td>
                        <td className="px-5 py-4" />
                        <td className="px-5 py-4" />
                        <td className="px-5 py-4" />
                        <td className="px-5 py-4 font-semibold text-slate-900">{currencyFormatter.format(summary.totalAmount)}</td>
                        <td className="px-5 py-4 text-slate-700">{summary.totalEntries} {summary.totalEntries === 1 ? "entry" : "entries"}</td>
                        <td className="px-5 py-4" />
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between md:px-5">
                  <p className="text-sm text-slate-600">
                    Showing {rows.length ? (currentPage - 1) * pageSize + 1 : 0} to {(currentPage - 1) * pageSize + rows.length} of {total} entries
                  </p>
                  <div className="flex items-center gap-2 self-end">
                    <button
                      className="rounded-xl border border-slate-300 px-4 py-2 text-sm disabled:opacity-50"
                      disabled={currentPage <= 1}
                      onClick={() => setPage((current) => Math.max(1, current - 1))}
                    >
                      Previous
                    </button>
                    <span className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-sm font-semibold text-white">{currentPage}</span>
                    <button
                      className="rounded-xl border border-slate-300 px-4 py-2 text-sm disabled:opacity-50"
                      disabled={!expenseQuery.data || currentPage * pageSize >= total}
                      onClick={() => setPage((current) => current + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <p>All amounts are in INR (₹)</p>
              <p>Report generated on {formatDateTime(generatedAt.toISOString())}</p>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function SummaryCard({
  icon,
  iconTone,
  label,
  value,
  meta
}: {
  icon: React.ReactNode;
  iconTone: string;
  label: string;
  value: string;
  meta: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5">
      <div className={`rounded-2xl p-4 ${iconTone}`}>{icon}</div>
      <div>
        <p className="text-sm text-slate-600">{label}</p>
        <p className="mt-1 text-3xl font-semibold text-slate-900">{value}</p>
        <p className="mt-1 text-sm text-slate-500">{meta}</p>
      </div>
    </div>
  );
}

function InfoChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-medium text-slate-900">{value}</p>
    </div>
  );
}
