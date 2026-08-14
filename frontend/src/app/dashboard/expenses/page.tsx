"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronDown, LayoutGrid, Plus, RotateCcw, ScrollText, Table as TableIcon, Tag, Wallet } from "lucide-react";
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
  const [viewMode, setViewMode] = useState<"CARD" | "TABLE">("TABLE");

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setViewMode("CARD");
    }
  }, []);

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
    if (dashboardQuery.data?.topCategory && dashboardQuery.data.monthlyExpense > 0) {
      const percent = Math.round((dashboardQuery.data.topCategory.amount / dashboardQuery.data.monthlyExpense) * 100);
      return {
        categoryName: dashboardQuery.data.topCategory.categoryName,
        amount: dashboardQuery.data.topCategory.amount,
        percent
      };
    }

    const summaryRows = filteredSummaryQuery.data?.rows ?? rows ?? [];
    if (summaryRows.length === 0) return null;

    const totalsByCategory: Record<string, { categoryName: string; amount: number }> = {};
    let totalExpenseAmount = 0;

    for (const row of summaryRows) {
      const catName = row.category?.name ?? "General Expense";
      const amt = Number(row.amount ?? 0);
      totalExpenseAmount += amt;
      if (!totalsByCategory[catName]) {
        totalsByCategory[catName] = { categoryName: catName, amount: 0 };
      }
      totalsByCategory[catName].amount += amt;
    }

    const sortedCategories = Object.values(totalsByCategory).sort((a, b) => b.amount - a.amount);
    if (sortedCategories.length === 0 || totalExpenseAmount <= 0) return null;

    const top = sortedCategories[0];
    const percent = Math.round((top.amount / totalExpenseAmount) * 100);
    return {
      categoryName: top.categoryName,
      amount: top.amount,
      percent
    };
  }, [dashboardQuery.data, filteredSummaryQuery.data, rows]);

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
              icon={<Wallet className="h-6 w-6" />}
              iconTone="bg-amber-100/70 text-amber-800"
              label="Filtered Total Expense"
              value={currencyFormatter.format(filteredSummary.amount)}
              meta={`${filteredSummary.count} ${filteredSummary.count === 1 ? "expense" : "expenses"}`}
              accentColor="bg-amber-600"
              valueClassName="text-amber-800 font-mono"
              bgClass="bg-amber-50/25"
            />
            <SummaryCard
              icon={<Wallet className="h-6 w-6" />}
              iconTone="bg-blue-100/70 text-blue-800"
              label="Today's Expense"
              value={currencyFormatter.format(dashboardQuery.data.todayExpense)}
              meta={`${dashboardQuery.data.todayExpenseCount} ${dashboardQuery.data.todayExpenseCount === 1 ? "expense" : "expenses"}`}
              accentColor="bg-blue-600"
              valueClassName="text-blue-800 font-mono"
              bgClass="bg-blue-50/20"
            />
            <SummaryCard
              icon={<CalendarDays className="h-6 w-6" />}
              iconTone="bg-emerald-100/70 text-emerald-800"
              label="This Month"
              value={currencyFormatter.format(dashboardQuery.data.monthlyExpense)}
              meta={`${dashboardQuery.data.monthlyExpenseCount} ${dashboardQuery.data.monthlyExpenseCount === 1 ? "expense" : "expenses"}`}
              accentColor="bg-emerald-600"
              valueClassName="text-emerald-800 font-mono"
              bgClass="bg-emerald-50/25"
            />
            <SummaryCard
              icon={<Tag className="h-6 w-6" />}
              iconTone="bg-purple-100/70 text-purple-800"
              label="Top Category"
              value={topCategoryMeta?.categoryName ?? "-"}
              meta={topCategoryMeta ? `${currencyFormatter.format(topCategoryMeta.amount)} (${topCategoryMeta.percent}%)` : "No category trends yet"}
              accentColor="bg-purple-600"
              valueClassName="text-purple-950 font-bold"
              bgClass="bg-purple-50/25"
            />
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Filter Expenses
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

                {viewMode === "CARD" ? (
                  <div className="p-4 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {rows.map((row) => {
                        const isActive = row.status === "ACTIVE";
                        return (
                          <div
                            key={row.id}
                            className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4.5 pl-6 shadow-sm hover:shadow-md transition space-y-3.5"
                          >
                            <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${isActive ? "bg-amber-600" : "bg-rose-600"}`} />

                            {/* Header */}
                            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                              <div className="min-w-0">
                                <h3 className="font-bold text-slate-900 text-base">{row.category?.name ?? "Expense"}</h3>
                                <p className="mt-0.5 text-xs font-medium text-slate-500 line-clamp-2">{getExpenseDescription(row)}</p>
                              </div>
                              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold flex-shrink-0 ${isActive ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-rose-50 text-rose-700 border border-rose-200"}`}>
                                {formatStatus(row.status)}
                              </span>
                            </div>

                            {/* Details Grid */}
                            <div className="grid grid-cols-2 gap-2.5 text-xs">
                              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                                <span className="text-slate-400 text-[11px] block font-medium">Expense Date</span>
                                <span className="font-semibold text-slate-800 mt-0.5 block">
                                  {new Date(row.expenseDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                                </span>
                              </div>
                              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                                <span className="text-slate-400 text-[11px] block font-medium">Payment Method</span>
                                <span className="font-semibold text-slate-800 mt-0.5 block">
                                  {formatPaymentMethod(row.paymentMethod)}
                                </span>
                              </div>
                            </div>

                            {/* Footer & Amount */}
                            <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between">
                              <div>
                                <span className="text-[11px] text-slate-400 block font-medium">Amount</span>
                                <span className="font-extrabold font-mono text-amber-800 text-base">
                                  {currencyFormatter.format(Number(row.amount ?? 0))}
                                </span>
                              </div>
                              <Link
                                href={`/dashboard/expenses/${row.id}`}
                                className="inline-flex items-center gap-1 text-xs font-bold text-[#7A1F2B] hover:text-[#5F1620] hover:underline"
                              >
                                <span>View Details</span>
                                <span aria-hidden="true">&rarr;</span>
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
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
                          <tr key={row.id} className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/70 transition">
                            <td className="px-5 py-4 align-top text-slate-700">{new Date(row.expenseDate).toLocaleDateString("en-IN")}</td>
                            <td className="px-5 py-4 align-top font-medium text-slate-900">{row.category?.name ?? "Expense"}</td>
                            <td className="px-5 py-4 align-top text-slate-700">{getExpenseDescription(row)}</td>
                            <td className="px-5 py-4 align-top text-slate-700">{formatPaymentMethod(row.paymentMethod)}</td>
                            <td className="px-5 py-4 align-top font-semibold font-mono text-slate-900">{currencyFormatter.format(Number(row.amount ?? 0))}</td>
                            <td className="px-5 py-4 align-top">
                              <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${row.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                                {formatStatus(row.status)}
                              </span>
                            </td>
                            <td className="px-5 py-4 align-top">
                              <Link href={`/dashboard/expenses/${row.id}`} className="inline-flex rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold text-[#7A1F2B] hover:bg-slate-50 transition">
                                View
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between md:px-5">
                  <p className="text-sm text-slate-600">
                    Showing {rows.length ? (currentPage - 1) * pageSize + 1 : 0} to {(currentPage - 1) * pageSize + rows.length} of {total} expenses
                  </p>
                  <div className="flex items-center gap-2 self-end">
                    <button
                      className="rounded-xl border border-slate-300 px-4 py-2 text-sm disabled:opacity-50 hover:bg-slate-50 transition"
                      disabled={currentPage <= 1}
                      onClick={() => setPage((current) => Math.max(1, current - 1))}
                    >
                      Previous
                    </button>
                    <span className="rounded-xl bg-[#7A1F2B] px-4 py-2 text-sm font-semibold text-white">{currentPage}</span>
                    <button
                      className="rounded-xl border border-slate-300 px-4 py-2 text-sm disabled:opacity-50 hover:bg-slate-50 transition"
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
  meta,
  accentColor = "",
  valueClassName = "text-slate-900",
  bgClass = "bg-white"
}: {
  icon: React.ReactNode;
  iconTone: string;
  label: string;
  value: string;
  meta: string;
  accentColor?: string;
  valueClassName?: string;
  bgClass?: string;
}) {
  return (
    <div className={`relative overflow-hidden rounded-2xl border border-slate-200 ${bgClass} p-6 pl-7 min-h-[124px] shadow-sm hover:shadow-md transition flex items-center gap-4.5`}>
      {accentColor ? <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${accentColor}`} /> : null}
      <div className={`rounded-2xl p-3.5 ${iconTone} flex-shrink-0`}>{icon}</div>
      <div className="min-w-0">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 truncate">{label}</p>
        <p className={`mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight truncate ${valueClassName}`}>{value}</p>
        <p className="mt-1 text-xs font-medium text-slate-500 truncate">{meta}</p>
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
