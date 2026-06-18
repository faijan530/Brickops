"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, RotateCcw, Wallet, ReceiptText, Tag, CreditCard, Info, ChevronDown } from "lucide-react";
import { EmptyState, ErrorState } from "@/components/feedback";
import { TableSkeleton } from "@/components/ui/loading";
import { PageBackLink } from "@/components/dashboard/navigation/PageBackLink";
import { usePlants } from "@/modules/auth/hooks";
import { useExpenses } from "@/modules/expense/hooks";
import { ExpenseDto, ExpensePaymentMethod } from "@/modules/expense/api";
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

const formatMonth = (value: string) => {
  const date = new Date(`${value}-01T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
};

const formatStatus = (value?: string | null) => (value === "ACTIVE" ? "Active" : value === "CANCELLED" ? "Cancelled" : "-");

const getDescription = (row: { paymentNotes?: string | null; notes?: string | null }) => row.paymentNotes?.trim() || row.notes?.trim() || "-";

type ViewReportBy = "expense-details" | "daily-summary" | "monthly-summary" | "category-summary" | "payment-method-summary";

type SummaryRow = {
  key: string;
  label: string;
  description: string;
  paymentMethod?: string;
  amount: number;
  entryCount: number;
  createdBy?: string;
};

type SelectOption = {
  label: string;
  value: string;
};

export default function ExpenseReportsPage() {
  const activePlantId = useAuthStore((state) => state.activePlantId);
  const plants = usePlants().data ?? [];
  const categories = useExpenseCategories().data ?? [];
  const [generatedAt, setGeneratedAt] = useState(() => new Date());
  const [viewBy, setViewBy] = useState<ViewReportBy>("expense-details");
  const [plantId, setPlantId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (plantId || !plants.length) return;
    const nextPlantId =
      (activePlantId && plants.some((plant) => plant.id === activePlantId) ? activePlantId : undefined) ??
      plants.find((plant) => plant.isDefault)?.id ??
      plants[0]?.id ??
      "";
    if (nextPlantId) {
      setPlantId(nextPlantId);
    }
  }, [activePlantId, plantId, plants]);

  const baseFilters = useMemo(
    () => ({
      plantId: plantId || undefined,
      categoryId: categoryId || undefined,
      paymentMethod: (paymentMethod || undefined) as ExpensePaymentMethod | undefined,
      expenseDateFrom: dateFrom ? new Date(`${dateFrom}T00:00:00.000Z`).toISOString() : undefined,
      expenseDateTo: dateTo ? new Date(`${dateTo}T23:59:59.999Z`).toISOString() : undefined
    }),
    [categoryId, dateFrom, dateTo, paymentMethod, plantId]
  );

  const expenseQuery = useExpenses({
    ...baseFilters,
    page,
    pageSize: 10
  });

  const sourceQuery = useExpenses({
    ...baseFilters,
    page: 1,
    pageSize: 200
  });

  useEffect(() => {
    if (!expenseQuery.isLoading && !expenseQuery.error) {
      setGeneratedAt(new Date());
    }
  }, [expenseQuery.error, expenseQuery.isLoading, viewBy, dateFrom, dateTo, categoryId, paymentMethod]);

  const detailRows = expenseQuery.data?.rows ?? [];
  const allFilteredRows = sourceQuery.data?.rows ?? [];
  const activeFilteredRows = useMemo(() => allFilteredRows.filter((row) => row.status === "ACTIVE"), [allFilteredRows]);
  const categoryOptions = useMemo<SelectOption[]>(
    () => [{ value: "", label: "All Categories" }, ...categories.map((category) => ({ value: category.id, label: category.name }))],
    [categories]
  );
  const paymentMethodOptions = useMemo<SelectOption[]>(
    () => [
      { value: "", label: "All Payment Methods" },
      { value: "CASH", label: "Cash" },
      { value: "UPI", label: "UPI" },
      { value: "BANK_TRANSFER", label: "Bank Transfer" },
      { value: "CHEQUE", label: "Cheque" }
    ],
    []
  );
  const viewByOptions = useMemo<SelectOption[]>(
    () => [
      { value: "expense-details", label: "Expense Details" },
      { value: "daily-summary", label: "Daily Summary" },
      { value: "monthly-summary", label: "Monthly Summary" },
      { value: "category-summary", label: "Category Summary" },
      { value: "payment-method-summary", label: "Payment Method Summary" }
    ],
    []
  );

  const groupedRows = useMemo(() => {
    const grouped = new Map<string, SummaryRow>();

    const upsert = (key: string, next: Omit<SummaryRow, "key" | "amount" | "entryCount">, amount: number) => {
      const existing = grouped.get(key);
      if (existing) {
        existing.amount += amount;
        existing.entryCount += 1;
        return;
      }
      grouped.set(key, {
        key,
        amount,
        entryCount: 1,
        ...next
      });
    };

      activeFilteredRows.forEach((row) => {
      const amount = Number(row.amount ?? 0);
      if (viewBy === "daily-summary") {
        const key = String(row.expenseDate).slice(0, 10);
        upsert(key, { label: formatDate(row.expenseDate), description: "Daily total", createdBy: "-" }, amount);
        return;
      }
      if (viewBy === "monthly-summary") {
        const key = String(row.expenseDate).slice(0, 7);
        upsert(key, { label: formatMonth(key), description: "Monthly total", createdBy: "-" }, amount);
        return;
      }
      if (viewBy === "category-summary") {
        const label = row.category?.name ?? "Uncategorized";
        upsert(label, { label, description: "Category total", createdBy: "-" }, amount);
        return;
      }
      if (viewBy === "payment-method-summary") {
        const label = formatPaymentMethod(row.paymentMethod);
        upsert(label, { label, description: "Payment total", paymentMethod: label, createdBy: "-" }, amount);
      }
    });

    return [...grouped.values()].sort((a, b) => b.amount - a.amount || a.label.localeCompare(b.label));
  }, [activeFilteredRows, viewBy]);

  const isDetailsMode = viewBy === "expense-details";
  const summaryModeRows = groupedRows;
  const pagedSummaryRows = summaryModeRows.slice((page - 1) * 10, page * 10);
  const visibleRows = isDetailsMode ? detailRows : pagedSummaryRows;
  const totalRows = isDetailsMode ? expenseQuery.data?.total ?? detailRows.length : summaryModeRows.length;
  const currentPage = isDetailsMode ? expenseQuery.data?.page ?? page : page;
  const pageSize = isDetailsMode ? expenseQuery.data?.pageSize ?? 10 : 10;
  const exportableCount = isDetailsMode ? activeFilteredRows.length : summaryModeRows.length;

  const summary = useMemo(() => {
    const totalAmount = activeFilteredRows.reduce((sum, row) => sum + Number(row.amount ?? 0), 0);
    const totalEntries = activeFilteredRows.length;
    const categoryMap = new Map<string, number>();
    const paymentMap = new Map<string, number>();

    activeFilteredRows.forEach((row) => {
      const amount = Number(row.amount ?? 0);
      const categoryName = row.category?.name ?? "Uncategorized";
      const paymentLabel = formatPaymentMethod(row.paymentMethod);
      categoryMap.set(categoryName, (categoryMap.get(categoryName) ?? 0) + amount);
      paymentMap.set(paymentLabel, (paymentMap.get(paymentLabel) ?? 0) + amount);
    });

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
  }, [activeFilteredRows]);

  const exportDisabled = sourceQuery.isLoading || Boolean(sourceQuery.error) || exportableCount === 0;

  const exportCurrentReport = () => {
    if (exportDisabled) return;

    const headers =
      viewBy === "expense-details"
        ? ["Date", "Category", "Description", "Payment Method", "Amount", "Created By", "Status"]
        : ["Date", "Category", "Description", "Payment Method", "Amount", "Created By"];

    const records =
      viewBy === "expense-details"
        ? activeFilteredRows.map((row) => [
            formatDate(row.expenseDate),
            row.category?.name ?? "-",
            getDescription(row),
            formatPaymentMethod(row.paymentMethod),
            currencyFormatter.format(Number(row.amount ?? 0)),
            row.createdByUser?.fullName ?? row.createdBy ?? "-",
            formatStatus(row.status)
          ])
        : summaryModeRows.map((row) => [
            row.label,
            viewBy === "category-summary" ? row.label : "-",
            row.description,
            viewBy === "payment-method-summary" ? row.paymentMethod ?? row.label : "-",
            currencyFormatter.format(row.amount),
            row.createdBy ?? "-"
          ]);

    const csv = [headers, ...records]
      .map((line) => line.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `expense-report-${viewBy}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setDateFrom("");
    setDateTo("");
    setCategoryId("");
    setPaymentMethod("");
    setPage(1);
  };

  const onViewByChange = (value: ViewReportBy) => {
    setViewBy(value);
    setPage(1);
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="space-y-4">
          <PageBackLink href="/dashboard/expenses" label="Back to Dashboard" />
          <header>
            <h1 className="text-3xl font-semibold text-slate-900">Expense Reports</h1>
            <p className="mt-1 text-sm text-slate-600">Analyse expenses with detailed reports and insights.</p>
          </header>
        </div>

        <button
          type="button"
          onClick={exportCurrentReport}
          disabled={exportDisabled}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          Export
        </button>
      </div>

      {expenseQuery.error ? <ErrorState message={getErrorMessage(expenseQuery.error, "Unable to load expense report.")} /> : null}
      {sourceQuery.isCachedFallback ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Offline mode: showing cached report. Last synced at {sourceQuery.lastRecentSyncAt ? formatDateTime(sourceQuery.lastRecentSyncAt) : "unknown"}.
        </div>
      ) : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <div className="space-y-2">
            <span className="text-sm font-medium text-slate-700">Date Range</span>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center">
              <input
                type="date"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
              />
              <span className="hidden text-center text-slate-400 sm:block">-</span>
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
              className="hidden w-full rounded-xl border border-slate-300 px-3 py-2 text-sm md:block"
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
          </label>

          <label className="space-y-2">
            <span className="text-sm font-medium text-slate-700">Payment Method</span>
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
              className="hidden w-full rounded-xl border border-slate-300 px-3 py-2 text-sm md:block"
              value={paymentMethod}
              onChange={(e) => {
                setPaymentMethod(e.target.value);
                setPage(1);
              }}
            >
              {paymentMethodOptions.map((option) => (
                <option key={option.value || "all-payment-methods"} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center justify-center gap-2 self-end rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-[#1D4ED8] hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Filters
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <label className="space-y-2 lg:min-w-[360px]">
            <span className="text-sm font-medium text-slate-700">View Report By</span>
            <div className="md:hidden">
              <MobileSelect value={viewBy} options={viewByOptions} onChange={(value) => onViewByChange(value as ViewReportBy)} />
            </div>
            <select className="hidden w-full rounded-xl border border-slate-300 px-3 py-2 text-sm md:block" value={viewBy} onChange={(e) => onViewByChange(e.target.value as ViewReportBy)}>
              {viewByOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <div className="inline-flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-sm text-blue-700">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Cancelled expenses are excluded from totals and summaries.</span>
          </div>
        </div>
      </section>

      {(expenseQuery.isLoading || sourceQuery.isLoading) ? (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <TableSkeleton columns={1} rows={1} />
            <TableSkeleton columns={1} rows={1} />
            <TableSkeleton columns={1} rows={1} />
            <TableSkeleton columns={1} rows={1} />
          </div>
          <TableSkeleton columns={8} rows={8} />
        </div>
      ) : (
        <>
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              icon={<Wallet className="h-7 w-7" />}
              iconTone="bg-blue-50 text-blue-700"
              label="Total Expense (Active)"
              value={currencyFormatter.format(summary.totalAmount)}
              meta={`${summary.totalEntries} ${summary.totalEntries === 1 ? "entries" : "entries"}`}
            />
            <SummaryCard
              icon={<ReceiptText className="h-7 w-7" />}
              iconTone="bg-emerald-50 text-emerald-700"
              label="Total Entries (Active)"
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
            <div className="border-b border-slate-200 px-4 py-4 md:px-5">
              <h2 className="text-lg font-semibold text-slate-900">
                {viewBy === "expense-details"
                  ? "Expense Details"
                  : viewBy === "daily-summary"
                    ? "Daily Summary"
                    : viewBy === "monthly-summary"
                      ? "Monthly Summary"
                      : viewBy === "category-summary"
                        ? "Category Summary"
                        : "Payment Method Summary"}
              </h2>
            </div>

            {!visibleRows.length ? (
              <div className="p-4">
                <EmptyState title="No Report Data" description="No report rows available for the selected filters." />
              </div>
            ) : (
              <>
                <div className="md:hidden">
                  {isDetailsMode
                    ? (visibleRows as ExpenseDto[]).map((row) => (
                        <article key={row.id} className="border-b border-slate-100 p-4 last:border-b-0">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900">{formatDate(row.expenseDate)}</p>
                              <p className="mt-1 text-sm font-medium text-slate-900">{row.category?.name ?? "-"}</p>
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

                          <a
                            href={`/dashboard/expenses/${row.id}`}
                            className="mt-3 inline-flex rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-medium text-[#1D4ED8] hover:bg-slate-50"
                          >
                            View
                          </a>
                        </article>
                      ))
                    : (visibleRows as SummaryRow[]).map((row) => (
                        <article key={row.key} className="border-b border-slate-100 p-4 last:border-b-0">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900">{row.label}</p>
                              <p className="mt-1 text-sm text-slate-600">{row.description}</p>
                            </div>
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                              {row.entryCount} {row.entryCount === 1 ? "entry" : "entries"}
                            </span>
                          </div>

                          <div className="mt-3 grid grid-cols-2 gap-2">
                            <InfoChip label="Amount" value={currencyFormatter.format(row.amount)} />
                            <InfoChip label="Created By" value={row.createdBy ?? "-"} />
                          </div>
                        </article>
                      ))}
                </div>

                <div className="hidden overflow-x-auto md:block">
                  {isDetailsMode ? (
                    <table className="min-w-full table-fixed text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-left text-slate-700">
                        <tr>
                          <th className="w-[12%] px-5 py-4 font-semibold">Date</th>
                          <th className="w-[14%] px-5 py-4 font-semibold">Category</th>
                          <th className="w-[24%] px-5 py-4 font-semibold">Description</th>
                          <th className="w-[14%] px-5 py-4 font-semibold">Payment Method</th>
                          <th className="w-[12%] px-5 py-4 font-semibold">Amount</th>
                          <th className="w-[12%] px-5 py-4 font-semibold">Created By</th>
                          <th className="w-[7%] px-5 py-4 font-semibold">Status</th>
                          <th className="w-[5%] px-5 py-4 font-semibold">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(visibleRows as ExpenseDto[]).map((row) => (
                          <tr key={row.id} className="border-b border-slate-100 last:border-b-0">
                            <td className="px-5 py-4 align-top text-slate-700">{formatDate(row.expenseDate)}</td>
                            <td className="px-5 py-4 align-top font-medium text-slate-900">{row.category?.name ?? "-"}</td>
                            <td className="px-5 py-4 align-top text-slate-700">{getDescription(row)}</td>
                            <td className="px-5 py-4 align-top text-slate-700">{formatPaymentMethod(row.paymentMethod)}</td>
                            <td className="px-5 py-4 align-top font-medium text-slate-900">{currencyFormatter.format(Number(row.amount ?? 0))}</td>
                            <td className="px-5 py-4 align-top text-slate-700">{row.createdByUser?.fullName ?? row.createdBy ?? "-"}</td>
                            <td className="px-5 py-4 align-top">
                              <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${row.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                                {formatStatus(row.status)}
                              </span>
                            </td>
                            <td className="px-5 py-4 align-top">
                              <a href={`/dashboard/expenses/${row.id}`} className="inline-flex rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-medium text-[#1D4ED8] hover:bg-slate-50">
                                View
                              </a>
                            </td>
                          </tr>
                        ))}
                        <tr className="bg-slate-50">
                          <td className="px-5 py-4 font-semibold text-slate-900">Total</td>
                          <td className="px-5 py-4" />
                          <td className="px-5 py-4" />
                          <td className="px-5 py-4" />
                          <td className="px-5 py-4 font-semibold text-slate-900">{currencyFormatter.format(summary.totalAmount)}</td>
                          <td className="px-5 py-4 text-slate-700">{summary.totalEntries} entries</td>
                          <td className="px-5 py-4" />
                          <td className="px-5 py-4" />
                        </tr>
                      </tbody>
                    </table>
                  ) : (
                    <table className="min-w-full table-fixed text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-left text-slate-700">
                        <tr>
                          <th className="w-[22%] px-5 py-4 font-semibold">Date</th>
                          <th className="w-[24%] px-5 py-4 font-semibold">Category</th>
                          <th className="w-[20%] px-5 py-4 font-semibold">Description</th>
                          <th className="w-[14%] px-5 py-4 font-semibold">Payment Method</th>
                          <th className="w-[12%] px-5 py-4 font-semibold">Amount</th>
                          <th className="w-[8%] px-5 py-4 font-semibold">Created By</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(visibleRows as SummaryRow[]).map((row) => (
                          <tr key={row.key} className="border-b border-slate-100 last:border-b-0">
                            <td className="px-5 py-4 align-top text-slate-700">{row.label}</td>
                            <td className="px-5 py-4 align-top font-medium text-slate-900">{viewBy === "category-summary" ? row.label : "-"}</td>
                            <td className="px-5 py-4 align-top text-slate-700">{row.description}</td>
                            <td className="px-5 py-4 align-top text-slate-700">{viewBy === "payment-method-summary" ? row.paymentMethod ?? row.label : "-"}</td>
                            <td className="px-5 py-4 align-top font-medium text-slate-900">{currencyFormatter.format(row.amount)}</td>
                            <td className="px-5 py-4 align-top text-slate-700">{row.createdBy ?? "-"}</td>
                          </tr>
                        ))}
                        <tr className="bg-slate-50">
                          <td className="px-5 py-4 font-semibold text-slate-900">Total</td>
                          <td className="px-5 py-4" />
                          <td className="px-5 py-4" />
                          <td className="px-5 py-4" />
                          <td className="px-5 py-4 font-semibold text-slate-900">{currencyFormatter.format(summary.totalAmount)}</td>
                          <td className="px-5 py-4 text-slate-700">{summary.totalEntries} entries</td>
                        </tr>
                      </tbody>
                    </table>
                  )}
                </div>

                {isDetailsMode && detailRows.some((row) => row.status === "CANCELLED") ? (
                  <div className="mx-4 mt-4 rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-sm text-blue-700 md:mx-5">
                    Cancelled expenses are shown in the details report but are excluded from totals and summaries.
                  </div>
                ) : null}

                <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between md:px-5">
                  <p className="text-sm text-slate-600">
                    Showing {visibleRows.length ? (currentPage - 1) * pageSize + 1 : 0} to {(currentPage - 1) * pageSize + visibleRows.length} of {totalRows} {isDetailsMode ? "entries" : "rows"}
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
                      disabled={currentPage * pageSize >= totalRows}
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
