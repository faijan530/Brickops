"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronDown, Plus, RotateCcw, ScrollText, Tag, Wallet } from "lucide-react";
import { EmptyState, ErrorState } from "@/components/feedback";
import { TableSkeleton } from "@/components/ui/loading";
import { useExpenseCategories } from "@/modules/master-data/hooks";
import { useExpenseDashboard, useExpenseOfflineSync, useExpenses } from "@/modules/expense/hooks";
import { getErrorMessage } from "@/utils/error";

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const formatPaymentMethod = (value?: string | null) => {
  if (!value) return "-";
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
};

const formatStatus = (value?: string | null) => (value === "ACTIVE" ? "Active" : value === "CANCELLED" ? "Cancelled" : "-");

const getExpenseDescription = (row: { paymentNotes?: string | null; notes?: string | null }) => row.paymentNotes?.trim() || row.notes?.trim() || "-";

type SelectOption = {
  label: string;
  value: string;
};

export default function ExpenseDashboardPage() {
  useExpenseOfflineSync();

  const categories = useExpenseCategories().data ?? [];
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [page, setPage] = useState(1);

  const dashboardFilters = useMemo(
    () => ({
      dateFrom: dateFrom ? new Date(`${dateFrom}T00:00:00.000Z`).toISOString() : undefined,
      dateTo: dateTo ? new Date(`${dateTo}T23:59:59.999Z`).toISOString() : undefined
    }),
    [dateFrom, dateTo]
  );

  const expenseFilters = useMemo(
    () => ({
      categoryId: categoryId || undefined,
      paymentMethod: (paymentMethod || undefined) as any,
      expenseDateFrom: dashboardFilters.dateFrom,
      expenseDateTo: dashboardFilters.dateTo,
      page,
      pageSize: 10
    }),
    [categoryId, paymentMethod, dashboardFilters, page]
  );

  const dashboardQuery = useExpenseDashboard(dashboardFilters);
  const expensesQuery = useExpenses(expenseFilters);
  const filteredSummaryQuery = useExpenses({
    ...expenseFilters,
    page: 1,
    pageSize: 200
  });

  const rows = expensesQuery.data?.rows ?? [];
  const total = expensesQuery.data?.total ?? rows.length;
  const currentPage = expensesQuery.data?.page ?? page;
  const pageSize = expensesQuery.data?.pageSize ?? 10;
  const categoryOptions = useMemo<SelectOption[]>(
    () => [{ value: "", label: "All Categories" }, ...categories.map((category) => ({ value: category.id, label: category.name }))],
    [categories]
  );
  const paymentMethodOptions = useMemo<SelectOption[]>(
    () => [
      { value: "", label: "All Methods" },
      { value: "CASH", label: "Cash" },
      { value: "UPI", label: "UPI" },
      { value: "BANK_TRANSFER", label: "Bank Transfer" },
      { value: "CHEQUE", label: "Cheque" }
    ],
    []
  );

  const filteredSummary = useMemo(() => {
    const summaryRows = filteredSummaryQuery.data?.rows ?? [];
    return {
      amount: summaryRows.reduce((sum, row) => sum + Number(row.amount ?? 0), 0),
      count: filteredSummaryQuery.data?.total ?? summaryRows.length
    };
  }, [filteredSummaryQuery.data]);

  const topCategoryMeta = useMemo(() => {
    if (!dashboardQuery.data?.topCategory || dashboardQuery.data.monthlyExpense <= 0) {
      return null;
    }
    const percent = Math.round((dashboardQuery.data.topCategory.amount / dashboardQuery.data.monthlyExpense) * 100);
    return { ...dashboardQuery.data.topCategory, percent };
  }, [dashboardQuery.data]);

  const resetFilters = () => {
    setDateFrom("");
    setDateTo("");
    setCategoryId("");
    setPaymentMethod("");
    setPage(1);
  };

  return (
    <div className="space-y-6 overflow-x-hidden pb-20 md:pb-6">
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-slate-900">Expense Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">Track and review operational expenses.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/expenses/reports" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700">
            <ScrollText className="h-4 w-4" />
            Reports
          </Link>
          <Link href="/dashboard/expenses/new" className="inline-flex items-center gap-2 rounded-xl bg-[#C2410C] px-4 py-2 text-sm font-medium text-white">
            <Plus className="h-4 w-4" />
            New Expense
          </Link>
        </div>
      </header>

      {dashboardQuery.error ? <ErrorState message={getErrorMessage(dashboardQuery.error, "Unable to load expense dashboard.")} /> : null}
      {dashboardQuery.isCachedFallback ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Offline mode: showing cached dashboard. Last synced at {dashboardQuery.lastDashboardSyncAt ? new Date(dashboardQuery.lastDashboardSyncAt).toLocaleString() : "unknown"}.
        </div>
      ) : null}

      {dashboardQuery.isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <TableSkeleton columns={1} rows={1} />
            <TableSkeleton columns={1} rows={1} />
            <TableSkeleton columns={1} rows={1} />
            <TableSkeleton columns={1} rows={1} />
          </div>
          <TableSkeleton columns={7} rows={8} />
        </div>
      ) : !dashboardQuery.data ? (
        <EmptyState title="No Expense Data" description="Expense dashboard will appear after the first expense is recorded." />
      ) : (
        <>
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              icon={<Wallet className="h-7 w-7" />}
              iconTone="bg-blue-50 text-blue-700"
              label="Filtered Total Expense"
              value={currencyFormatter.format(filteredSummary.amount)}
              meta={`${filteredSummary.count} ${filteredSummary.count === 1 ? "expense" : "expenses"}`}
            />
            <SummaryCard
              icon={<Wallet className="h-7 w-7" />}
              iconTone="bg-blue-50 text-blue-700"
              label="Today's Expense"
              value={currencyFormatter.format(dashboardQuery.data.todayExpense)}
              meta={`${dashboardQuery.data.todayExpenseCount} ${dashboardQuery.data.todayExpenseCount === 1 ? "expense" : "expenses"}`}
            />
            <SummaryCard
              icon={<CalendarDays className="h-7 w-7" />}
              iconTone="bg-emerald-50 text-emerald-700"
              label="This Month"
              value={currencyFormatter.format(dashboardQuery.data.monthlyExpense)}
              meta={`${dashboardQuery.data.monthlyExpenseCount} ${dashboardQuery.data.monthlyExpenseCount === 1 ? "expense" : "expenses"}`}
            />
            <SummaryCard
              icon={<Tag className="h-7 w-7" />}
              iconTone="bg-amber-50 text-amber-700"
              label="Top Category"
              value={topCategoryMeta?.categoryName ?? "-"}
              meta={topCategoryMeta ? `${currencyFormatter.format(topCategoryMeta.amount)} (${topCategoryMeta.percent}%)` : "No category trends yet"}
            />
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                <input
                  type="date"
                  className="w-full min-w-0 max-w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setPage(1);
                  }}
                />
                <input
                  type="date"
                  className="w-full min-w-0 max-w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setPage(1);
                  }}
                />
              </div>

              <div className="min-w-0">
                <div className="md:hidden">
                  <MobileSelect
                    value={categoryId}
                    options={categoryOptions}
                    onChange={(value) => {
                      setCategoryId(value);
                      setPage(1);
                    }}
                  />
                </div>
                <select
                  className="hidden w-full min-w-0 max-w-full rounded-xl border border-slate-300 px-3 py-2 text-sm md:block"
                  value={categoryId}
                  onChange={(e) => {
                    setCategoryId(e.target.value);
                    setPage(1);
                  }}
                >
                  {categoryOptions.map((option) => (
                    <option key={option.value || "all-categories"} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0">
                <div className="md:hidden">
                  <MobileSelect
                    value={paymentMethod}
                    options={paymentMethodOptions}
                    onChange={(value) => {
                      setPaymentMethod(value);
                      setPage(1);
                    }}
                  />
                </div>
                <select
                  className="hidden w-full min-w-0 max-w-full rounded-xl border border-slate-300 px-3 py-2 text-sm md:block"
                  value={paymentMethod}
                  onChange={(e) => {
                    setPaymentMethod(e.target.value);
                    setPage(1);
                  }}
                >
                  {paymentMethodOptions.map((option) => (
                    <option key={option.value || "all-methods"} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex w-full max-w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-[#1D4ED8] hover:bg-slate-50 lg:w-auto"
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </button>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {expensesQuery.isLoading ? (
              <div className="p-4">
                <TableSkeleton columns={7} rows={8} />
              </div>
            ) : rows.length ? (
              <>
                <div className="border-b border-slate-200 px-4 py-4 md:px-5">
                  <h2 className="text-xl font-semibold text-slate-900">Recent Expenses</h2>
                </div>

                <div className="md:hidden">
                  {rows.map((row) => (
                    <div key={row.id} className="border-b border-slate-100 p-4 last:border-b-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900">{row.category?.name ?? "Expense"}</p>
                          <p className="mt-1 text-sm text-slate-600">{getExpenseDescription(row)}</p>
                        </div>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${row.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                          {formatStatus(row.status)}
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <InfoChip label="Date" value={new Date(row.expenseDate).toLocaleDateString("en-IN")} />
                        <InfoChip label="Payment" value={formatPaymentMethod(row.paymentMethod)} />
                        <InfoChip label="Amount" value={currencyFormatter.format(Number(row.amount ?? 0))} />
                      </div>

                      <Link
                        href={`/dashboard/expenses/${row.id}`}
                        className="mt-3 inline-flex rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-medium text-[#1D4ED8] hover:bg-slate-50"
                      >
                        View
                      </Link>
                    </div>
                  ))}
                </div>

                <div className="hidden overflow-x-auto md:block">
                  <table className="min-w-full table-fixed text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-left text-slate-700">
                      <tr>
                        <th className="w-[14%] px-5 py-4 font-semibold">Date</th>
                        <th className="w-[14%] px-5 py-4 font-semibold">Category</th>
                        <th className="w-[26%] px-5 py-4 font-semibold">Description</th>
                        <th className="w-[16%] px-5 py-4 font-semibold">Payment Method</th>
                        <th className="w-[13%] px-5 py-4 font-semibold">Amount</th>
                        <th className="w-[9%] px-5 py-4 font-semibold">Status</th>
                        <th className="w-[8%] px-5 py-4 font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.id} className="border-b border-slate-100 last:border-b-0">
                          <td className="px-5 py-4 align-top text-slate-700">{new Date(row.expenseDate).toLocaleDateString("en-IN")}</td>
                          <td className="px-5 py-4 align-top font-medium text-slate-900">{row.category?.name ?? "Expense"}</td>
                          <td className="px-5 py-4 align-top text-slate-700">{getExpenseDescription(row)}</td>
                          <td className="px-5 py-4 align-top text-slate-700">{formatPaymentMethod(row.paymentMethod)}</td>
                          <td className="px-5 py-4 align-top font-medium text-slate-900">{currencyFormatter.format(Number(row.amount ?? 0))}</td>
                          <td className="px-5 py-4 align-top">
                            <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${row.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                              {formatStatus(row.status)}
                            </span>
                          </td>
                          <td className="px-5 py-4 align-top">
                            <Link href={`/dashboard/expenses/${row.id}`} className="inline-flex rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-medium text-[#1D4ED8] hover:bg-slate-50">
                              View
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between md:px-5">
                  <p className="text-sm text-slate-600">
                    Showing {rows.length ? (currentPage - 1) * pageSize + 1 : 0} to {(currentPage - 1) * pageSize + rows.length} of {total} expenses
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
                      disabled={!expensesQuery.data || currentPage * pageSize >= total}
                      onClick={() => setPage((current) => current + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="p-4">
                <EmptyState title="No Expenses" description="No expenses found for the selected filters." />
              </div>
            )}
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

function MobileSelect({
  value,
  options,
  onChange
}: {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const selected = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    const close = (event: MouseEvent | TouchEvent) => {
      if (!rootRef.current) return;
      if (!rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
    };
  }, []);

  return (
    <div ref={rootRef} className="relative w-full min-w-0 max-w-full">
      <button
        type="button"
        className="flex min-h-11 w-full min-w-0 max-w-full items-center justify-between rounded-xl border border-slate-300 bg-white px-3 py-2 text-left text-sm text-slate-900"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="truncate">{selected?.label ?? "-"}</span>
        <ChevronDown className={`h-4 w-4 flex-shrink-0 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open ? (
        <div className="absolute inset-x-0 top-[calc(100%+6px)] z-30 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
          {options.map((option) => (
            <button
              key={option.value || option.label}
              type="button"
              className={`block w-full px-3 py-2 text-left text-sm ${option.value === value ? "bg-blue-600 text-white" : "text-slate-700 hover:bg-slate-50"}`}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
