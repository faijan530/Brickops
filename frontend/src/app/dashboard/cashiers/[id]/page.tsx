"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { LayoutGrid, Table as TableIcon, RotateCcw } from "lucide-react";
import { PageBackLink } from "@/components/dashboard/navigation/PageBackLink";
import {
  useCashiers,
  useCashierSummary,
  useCashierLedger,
  useEligibleUsers,
  useRecordCashHandover
} from "@/modules/cashier/hooks";
import { EmptyState } from "@/components/dashboard/widgets/EmptyState";
import { ErrorState, RetryState } from "@/components/feedback";
import { CardSkeleton, TableSkeleton } from "@/components/ui/loading";
import { errorMapper } from "@/utils/error";

type LedgerFilters = {
  transactionType: string;
  dateFrom: string;
  dateTo: string;
  search: string;
};

const EMPTY_FILTERS: LedgerFilters = {
  transactionType: "",
  dateFrom: "",
  dateTo: "",
  search: ""
};

export default function CashierAccountPage() {
  const params = useParams<{ id: string }>();
  const cashierId = params?.id ?? "";

  const [filters, setFilters] = useState<LedgerFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [viewMode, setViewMode] = useState<"CARD" | "TABLE">("TABLE");
  const [showReversed, setShowReversed] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setViewMode("CARD");
    }
  }, []);

  // Handover modal states
  const [showHandoverModal, setShowHandoverModal] = useState(false);
  const [handoverAmount, setHandoverAmount] = useState("");
  const [receivedByUserId, setReceivedByUserId] = useState("");
  const [handoverDate, setHandoverDate] = useState(new Date().toISOString().split("T")[0]);
  const [handoverRemarks, setHandoverRemarks] = useState("");
  const [handoverError, setHandoverError] = useState("");
  const [handoverSubmitting, setHandoverSubmitting] = useState(false);

  const { data: cashiers, isLoading: cashiersLoading } = useCashiers();
  const { data: summary, isLoading: summaryLoading } = useCashierSummary(cashierId);
  const { data: eligibleUsers } = useEligibleUsers();
  const recordHandoverMutation = useRecordCashHandover();

  const queryParams = useMemo(
    () => ({
      page,
      pageSize,
      transactionType: filters.transactionType ? (filters.transactionType as any) : undefined,
      dateFrom: filters.dateFrom ? new Date(`${filters.dateFrom}T00:00:00.000Z`).toISOString() : undefined,
      dateTo: filters.dateTo ? new Date(`${filters.dateTo}T23:59:59.999Z`).toISOString() : undefined,
      search: filters.search || undefined
    }),
    [filters, page]
  );

  const { data: ledger, isLoading: ledgerLoading, error: ledgerError, refetch } = useCashierLedger(
    cashierId,
    queryParams
  );

  const cashier = cashiers?.find((c) => c.id === cashierId);

  const rawRows = ledger?.rows ?? [];
  const rows = useMemo(() => {
    if (showReversed) return rawRows;
    return rawRows.filter(
      (r) => r.status !== "REVERSED" && !r.transactionType.endsWith("_REVERSAL")
    );
  }, [rawRows, showReversed]);

  const totalCount = ledger?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const handleHandoverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setHandoverError("");
    const amountNum = parseFloat(handoverAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      setHandoverError("Amount must be greater than zero");
      return;
    }
    if (!receivedByUserId) {
      setHandoverError("Please select who received the cash");
      return;
    }

    setHandoverSubmitting(true);
    try {
      await recordHandoverMutation.mutateAsync({
        cashierId,
        amount: amountNum,
        receivedByUserId,
        handoverDate: new Date(`${handoverDate}T12:00:00.000Z`).toISOString(),
        remarks: handoverRemarks || undefined
      });
      setShowHandoverModal(false);
      setHandoverAmount("");
      setReceivedByUserId("");
      setHandoverRemarks("");
      void refetch();
    } catch (err: any) {
      setHandoverError(errorMapper(err).userMessage);
    } finally {
      setHandoverSubmitting(false);
    }
  };

  if (cashiersLoading || summaryLoading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
        <TableSkeleton rows={5} columns={7} />
      </div>
    );
  }

  if (!cashier) {
    return <ErrorState message="Cashier account not found." />;
  }

  const stats = summary ?? {
    openingBalance: "0",
    totalCredit: "0",
    totalDebit: "0",
    currentBalance: "0"
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2">
        <PageBackLink href="/dashboard/cashiers" label="Back to Cashiers" />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-3xl font-semibold tracking-tight text-[#0F172A] md:text-4xl">
              {cashier.user.fullName}
            </h2>
            <p className="text-sm text-slate-600">
              Plant: <span className="font-semibold">{cashier.plant.name}</span> | Status:{" "}
              <span className={`font-semibold ${cashier.isActive ? "text-emerald-700" : "text-slate-600"}`}>
                {cashier.isActive ? "Active" : "Inactive"}
              </span>
            </p>
          </div>
          {cashier.isActive && (
            <button
              onClick={() => setShowHandoverModal(true)}
              className="inline-flex items-center justify-center rounded-lg bg-[#7A1F2B] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#631822] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7A1F2B] transition"
            >
              Record Handover
            </button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Opening Balance"
          value={formatMoney(stats.openingBalance)}
          note="Initial cash"
          accentColor="bg-purple-600"
        />
        <StatCard
          label="Total Credit"
          value={formatMoney(stats.totalCredit)}
          valueClassName="text-emerald-700"
          note="Total collections"
          accentColor="bg-emerald-600"
        />
        <StatCard
          label="Total Debit"
          value={formatMoney(stats.totalDebit)}
          valueClassName="text-rose-700"
          note="Total expenses paid"
          accentColor="bg-rose-600"
        />
        <StatCard
          label="Current Balance"
          value={formatMoney(stats.currentBalance)}
          note="Cash in hand"
          accentColor="bg-blue-600"
        />
      </div>

      {/* Filter controls */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Filter Ledger History
          </span>
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {/* Show / Hide Reversed Toggle */}
            <button
              type="button"
              onClick={() => setShowReversed(!showReversed)}
              className={`h-10 px-3.5 text-xs font-bold rounded-xl border transition inline-flex items-center gap-1.5 ${
                showReversed
                  ? "bg-purple-50 text-purple-700 border-purple-200 shadow-sm"
                  : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{showReversed ? "Hide Reversed" : "Show Reversed"}</span>
            </button>

            {/* Cards vs Table Segmented Toggle */}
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
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="min-w-0 text-sm text-slate-600">
            <span className="mb-1 block font-medium">Search Remarks</span>
            <input
              className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="Search by remarks..."
              value={filters.search}
              onChange={(e) => {
                setFilters((c) => ({ ...c, search: e.target.value }));
                setPage(1);
              }}
            />
          </label>

          <label className="min-w-0 text-sm text-slate-600">
            <span className="mb-1 block font-medium">Transaction Type</span>
            <select
              className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              value={filters.transactionType}
              onChange={(e) => {
                setFilters((c) => ({ ...c, transactionType: e.target.value }));
                setPage(1);
              }}
            >
              <option value="">All Types</option>
              <option value="OPENING_BALANCE">Opening Balance</option>
              <option value="CUSTOMER_PAYMENT">Customer Payment</option>
              <option value="CUSTOMER_PAYMENT_REVERSAL">Payment Reversal</option>
              <option value="EXPENSE">Expense</option>
              <option value="EXPENSE_REVERSAL">Expense Reversal</option>
              <option value="MANUAL_DEBIT">Cash Handover</option>
            </select>
          </label>

          <label className="min-w-0 text-sm text-slate-600">
            <span className="mb-1 block font-medium">From Date</span>
            <input
              className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              type="date"
              value={filters.dateFrom}
              onChange={(e) => {
                setFilters((c) => ({ ...c, dateFrom: e.target.value }));
                setPage(1);
              }}
            />
          </label>

          <label className="min-w-0 text-sm text-slate-600">
            <span className="mb-1 block font-medium">To Date</span>
            <input
              className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              type="date"
              value={filters.dateTo}
              onChange={(e) => {
                setFilters((c) => ({ ...c, dateTo: e.target.value }));
                setPage(1);
              }}
            />
          </label>
        </div>
      </section>

      {/* Ledger Table */}
      {ledgerLoading ? (
        <TableSkeleton rows={5} columns={8} />
      ) : ledgerError ? (
        <RetryState
          message="Failed to load ledger history."
          onRetry={() => void refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState title="No transactions found" description="No ledger history matches the selected filters." />
      ) : viewMode === "CARD" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {rows.map((row) => {
              const isReversed = row.status === "REVERSED";
              const credit = Number(row.creditAmount) || 0;
              const debit = Number(row.debitAmount) || 0;

              return (
                <div
                  key={row.id}
                  className={`relative overflow-hidden p-4 pl-6 rounded-2xl border border-slate-200 bg-white shadow-sm hover:shadow-md space-y-3 transition ${
                    isReversed ? "bg-slate-50/75 opacity-70" : ""
                  }`}
                >
                  <div
                    className={`absolute left-0 top-0 bottom-0 w-1.5 ${
                      isReversed
                        ? "bg-slate-300"
                        : credit > 0
                          ? "bg-emerald-600"
                          : debit > 0
                            ? "bg-rose-600"
                            : "bg-[#7A1F2B]"
                    }`}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-xs font-bold ${isReversed ? "text-slate-400 line-through" : "text-slate-900"}`}>
                        {new Date(row.transactionDate).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric"
                        })}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${getTypeClass(
                          row.transactionType,
                          row.status
                        )}`}
                      >
                        {getTypeLabel(row.transactionType, row.status, row.fundingSourceType, row.referenceType)}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500 font-medium">By {row.createdByUser.fullName}</span>
                  </div>

                  {row.referenceId || row.remarks ? (
                    <div className="space-y-1 bg-slate-50/80 p-2.5 rounded-xl border border-slate-100 text-xs">
                      {row.referenceId ? (
                        <p className="text-[11px] font-mono text-slate-500 truncate" title={row.referenceId}>
                          <span className="font-semibold text-slate-400 font-sans">Ref:</span> {row.referenceId}
                        </p>
                      ) : null}
                      {row.remarks ? (
                        <p className={`text-xs ${isReversed ? "text-slate-400 italic" : "text-slate-700"}`}>
                          {row.remarks}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="grid grid-cols-3 gap-2 text-xs pt-1 border-t border-slate-100">
                    <div>
                      <span className="text-slate-400 text-[11px] block font-medium">Credit</span>
                      <span className={`font-mono ${isReversed ? "text-slate-400 line-through" : credit > 0 ? "text-emerald-700 font-bold" : "text-slate-400"}`}>
                        {credit > 0 ? formatMoney(credit) : "-"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[11px] block font-medium">Debit</span>
                      <span className={`font-mono ${isReversed ? "text-slate-400 line-through" : debit > 0 ? "text-rose-700 font-bold" : "text-slate-400"}`}>
                        {debit > 0 ? formatMoney(debit) : "-"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[11px] block font-medium">Balance</span>
                      <span className={`font-mono font-bold ${isReversed ? "text-slate-400" : "text-slate-900"}`}>
                        {formatMoney(row.runningBalance)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination for Card View */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-200 bg-white px-4 py-3 sm:px-6 rounded-2xl border shadow-sm">
              <div className="flex flex-1 justify-between sm:hidden">
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                  className="relative inline-flex items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page === totalPages}
                  onClick={() => setPage(page + 1)}
                  className="relative ml-3 inline-flex items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
              <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm text-slate-700">
                    Showing <span className="font-medium">{(page - 1) * pageSize + 1}</span> to{" "}
                    <span className="font-medium">
                      {Math.min(page * pageSize, totalCount)}
                    </span>{" "}
                    of <span className="font-medium">{totalCount}</span> results
                  </p>
                </div>
                <div>
                  <nav className="isolate inline-flex -space-x-px rounded-md shadow-sm" aria-label="Pagination">
                    <button
                      type="button"
                      disabled={page === 1}
                      onClick={() => setPage(page - 1)}
                      className="relative inline-flex items-center rounded-l-md px-2 py-2 text-slate-400 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                    >
                      <span className="sr-only">Previous</span>
                      ◀
                    </button>
                    {Array.from({ length: totalPages }).map((_, i) => (
                      <button
                        key={i + 1}
                        type="button"
                        onClick={() => setPage(i + 1)}
                        aria-current={page === i + 1 ? "page" : undefined}
                        className={`relative inline-flex items-center px-4 py-2 text-sm font-semibold focus:z-20 ${
                          page === i + 1
                            ? "z-10 bg-[#7A1F2B] text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7A1F2B]"
                            : "text-slate-900 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 focus:outline-offset-0"
                        }`}
                      >
                        {i + 1}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={page === totalPages}
                      onClick={() => setPage(page + 1)}
                      className="relative inline-flex items-center rounded-r-md px-2 py-2 text-slate-400 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                    >
                      <span className="sr-only">Next</span>
                      ▶
                    </button>
                  </nav>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm text-slate-600">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-700">
                <tr>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4">Reference ID</th>
                  <th className="px-6 py-4 text-right">Credit</th>
                  <th className="px-6 py-4 text-right">Debit</th>
                  <th className="px-6 py-4 text-right">Running Balance</th>
                  <th className="px-6 py-4">Entered By</th>
                  <th className="px-6 py-4">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    className={`hover:bg-slate-50/55 transition ${
                      row.status === "REVERSED" ? "bg-slate-50/75 opacity-60 line-through" : ""
                    }`}
                  >
                    <td className="px-6 py-4 font-medium text-slate-900 whitespace-nowrap">
                      {new Date(row.transactionDate).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric"
                      })}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${getTypeClass(
                          row.transactionType,
                          row.status
                        )}`}
                      >
                        {getTypeLabel(row.transactionType, row.status, row.fundingSourceType, row.referenceType)}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs max-w-[120px] truncate" title={row.referenceId ?? ""}>
                      {row.referenceId ?? "N/A"}
                    </td>
                    <td className="px-6 py-4 text-right font-mono text-emerald-700">
                      {Number(row.creditAmount) > 0 ? formatMoney(row.creditAmount) : "-"}
                    </td>
                    <td className="px-6 py-4 text-right font-mono text-rose-700">
                      {Number(row.debitAmount) > 0 ? formatMoney(row.debitAmount) : "-"}
                    </td>
                    <td className="px-6 py-4 text-right font-mono font-semibold text-slate-900">
                      {formatMoney(row.runningBalance)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">{row.createdByUser.fullName}</td>
                    <td className="px-6 py-4 max-w-xs truncate" title={row.remarks ?? ""}>
                      {row.remarks ?? "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-200 bg-white px-4 py-3 sm:px-6">
              <div className="flex flex-1 justify-between sm:hidden">
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                  className="relative inline-flex items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page === totalPages}
                  onClick={() => setPage(page + 1)}
                  className="relative ml-3 inline-flex items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
              <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm text-slate-700">
                    Showing <span className="font-medium">{(page - 1) * pageSize + 1}</span> to{" "}
                    <span className="font-medium">
                      {Math.min(page * pageSize, totalCount)}
                    </span>{" "}
                    of <span className="font-medium">{totalCount}</span> results
                  </p>
                </div>
                <div>
                  <nav className="isolate inline-flex -space-x-px rounded-md shadow-sm" aria-label="Pagination">
                    <button
                      type="button"
                      disabled={page === 1}
                      onClick={() => setPage(page - 1)}
                      className="relative inline-flex items-center rounded-l-md px-2 py-2 text-slate-400 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                    >
                      <span className="sr-only">Previous</span>
                      ◀
                    </button>
                    {Array.from({ length: totalPages }).map((_, i) => (
                      <button
                        key={i + 1}
                        type="button"
                        onClick={() => setPage(i + 1)}
                        aria-current={page === i + 1 ? "page" : undefined}
                        className={`relative inline-flex items-center px-4 py-2 text-sm font-semibold focus:z-20 ${
                          page === i + 1
                            ? "z-10 bg-[#7A1F2B] text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7A1F2B]"
                            : "text-slate-900 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 focus:outline-offset-0"
                        }`}
                      >
                        {i + 1}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={page === totalPages}
                      onClick={() => setPage(page + 1)}
                      className="relative inline-flex items-center rounded-r-md px-2 py-2 text-slate-400 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                    >
                      <span className="sr-only">Next</span>
                      ▶
                    </button>
                  </nav>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {showHandoverModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-100 bg-white p-6 shadow-xl animate-in zoom-in-95 duration-200">
            <h3 className="text-xl font-bold text-slate-900">Record Cash Handover</h3>
            <p className="mt-1 text-sm text-slate-500">
              Document cash given by this cashier to a manager or owner. This will be posted as a debit.
            </p>

            <form onSubmit={handleHandoverSubmit} className="mt-4 space-y-4">
              {handoverError && (
                <div className="rounded-lg bg-rose-50 border border-rose-100 p-3 text-sm text-rose-700 font-medium">
                  {handoverError}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700">Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  min="0.01"
                  value={handoverAmount}
                  onChange={(e) => setHandoverAmount(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#7A1F2B] focus:outline-none focus:ring-1 focus:ring-[#7A1F2B]"
                  placeholder="e.g. 5000"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">Received By</label>
                <select
                  required
                  value={receivedByUserId}
                  onChange={(e) => setReceivedByUserId(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#7A1F2B] focus:outline-none focus:ring-1 focus:ring-[#7A1F2B] bg-white"
                >
                  <option value="">Select receiver...</option>
                  {eligibleUsers?.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.fullName} ({user.mobile})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">Handover Date</label>
                <input
                  type="date"
                  required
                  value={handoverDate}
                  onChange={(e) => setHandoverDate(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#7A1F2B] focus:outline-none focus:ring-1 focus:ring-[#7A1F2B]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">Remarks</label>
                <textarea
                  value={handoverRemarks}
                  onChange={(e) => setHandoverRemarks(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#7A1F2B] focus:outline-none focus:ring-1 focus:ring-[#7A1F2B]"
                  placeholder="Additional notes..."
                  rows={2}
                />
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowHandoverModal(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={handoverSubmitting}
                  className="rounded-lg bg-[#7A1F2B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#631822] disabled:opacity-50 transition"
                >
                  {handoverSubmitting ? "Recording..." : "Record Handover"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  valueClassName = "text-[#0F172A]",
  note,
  accentColor = ""
}: {
  label: string;
  value: string;
  valueClassName?: string;
  note: string;
  accentColor?: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 pl-6 shadow-sm hover:shadow-md transition">
      {accentColor ? <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${accentColor}`} /> : null}
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
      <p className={`mt-2 text-2xl font-bold ${valueClassName}`}>{value}</p>
      <p className="mt-1 text-xs text-slate-400">{note}</p>
    </div>
  );
}

function formatMoney(amount: string | number) {
  const numeric = typeof amount === "string" ? parseFloat(amount) : amount;
  if (Number.isNaN(numeric)) return "₹0.00";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR"
  }).format(numeric);
}

function getTypeLabel(type: string, status: string, fundingSourceType?: string, referenceType?: string) {
  if (status === "REVERSED") {
    if (type === "CUSTOMER_PAYMENT") return "Reversed Credit";
    if (type === "EXPENSE") return "Cancelled Debit";
  }
  if (type === "MANUAL_CREDIT" && fundingSourceType) {
    switch (fundingSourceType) {
      case "OWNER_CONTRIBUTION":
        return "Owner Funds";
      case "LOAN_RECEIVED":
        return "Borrowed Money";
      case "ACCOUNT_TRANSFER":
        return "Account Transfer";
      case "OTHER_RECEIPT":
        return "Other Receipt";
      default:
        break;
    }
  }
  if (type === "MANUAL_CREDIT" && referenceType === "CASH_HANDOVER") {
    return "Cash Handover Received";
  }
  switch (type) {
    case "OPENING_BALANCE":
      return "Opening Balance";
    case "CUSTOMER_PAYMENT":
      return "Customer Payment";
    case "CUSTOMER_PAYMENT_REVERSAL":
      return "Payment Reversal";
    case "EXPENSE":
      return "Expense";
    case "EXPENSE_REVERSAL":
      return "Expense Reversal";
    case "MANUAL_DEBIT":
      return "Cash Handover";
    case "MANUAL_CREDIT":
      return "Manual Credit";
    default:
      return type;
  }
}

function getTypeClass(type: string, status: string) {
  if (status === "REVERSED") {
    return "bg-slate-100 text-slate-500 border border-slate-200";
  }
  switch (type) {
    case "OPENING_BALANCE":
      return "bg-sky-50 text-sky-700 border border-sky-200";
    case "CUSTOMER_PAYMENT":
      return "bg-emerald-50 text-emerald-700 border border-emerald-200";
    case "CUSTOMER_PAYMENT_REVERSAL":
      return "bg-rose-50 text-rose-700 border border-rose-200";
    case "EXPENSE":
      return "bg-amber-50 text-amber-700 border border-amber-200";
    case "EXPENSE_REVERSAL":
      return "bg-sky-50 text-sky-700 border border-sky-200";
    case "MANUAL_DEBIT":
      return "bg-rose-50 text-rose-700 border border-rose-200";
    case "MANUAL_CREDIT":
      return "bg-emerald-50 text-emerald-700 border border-emerald-200";
    default:
      return "bg-slate-50 text-slate-600 border border-slate-200";
  }
}