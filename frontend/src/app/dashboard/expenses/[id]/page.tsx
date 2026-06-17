"use client";

import { ReactNode, useState } from "react";
import { useParams } from "next/navigation";
import { EmptyState, ErrorState } from "@/components/feedback";
import { ButtonLoader, TableSkeleton } from "@/components/ui/loading";
import { useExpenseById, useUpdateExpense } from "@/modules/expense/hooks";
import { ExpenseLedgerType, ExpensePaymentMethod, ExpenseStatus } from "@/modules/expense/api";
import { getErrorMessage } from "@/utils/error";
import { PageBackLink } from "@/components/dashboard/navigation/PageBackLink";

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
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

function formatStatus(value?: ExpenseStatus | null) {
  if (value === "ACTIVE") return "Active";
  if (value === "CANCELLED") return "Cancelled";
  return "Unknown";
}

function formatPaymentMethod(value?: ExpensePaymentMethod | null) {
  if (!value) return "Not specified";
  return value
    .split("_")
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(" ");
}

function formatLedgerTitle(value?: ExpenseLedgerType | null) {
  if (value === "EXPENSE_CREATED") return "Expense created";
  if (value === "EXPENSE_UPDATED") return "Expense updated";
  if (value === "EXPENSE_CANCELLED") return "Expense cancelled";
  return "Activity updated";
}

function formatLedgerDescription(value?: ExpenseLedgerType | null) {
  if (value === "EXPENSE_CREATED") return "Expense has been created successfully.";
  if (value === "EXPENSE_CANCELLED") return "Expense has been cancelled.";
  if (value === "EXPENSE_UPDATED") return "Expense details were updated.";
  return "Expense activity recorded.";
}

function formatDateTime(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateTimeFormatter.format(date);
}

function DetailRow({
  label,
  value,
  className
}: {
  label: string;
  value: ReactNode;
  className?: string;
}) {
  return (
    <div className={`grid gap-1 border-b border-slate-100 py-4 last:border-b-0 sm:grid-cols-[140px,1fr] sm:gap-4 ${className ?? ""}`}>
      <span className="text-sm font-medium text-slate-500">{label}</span>
      <div className="text-sm font-semibold text-slate-900">{value}</div>
    </div>
  );
}

export default function ExpenseDetailPage() {
  const params = useParams<{ id: string }>();
  const expenseQuery = useExpenseById(params.id);
  const updateExpense = useUpdateExpense();
  const [error, setError] = useState<string | null>(null);

  if (expenseQuery.isLoading) {
    return (
      <div className="space-y-4">
        <PageBackLink href="/dashboard/expenses" label="Back to Expenses" />
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <TableSkeleton columns={2} rows={6} />
        </div>
      </div>
    );
  }

  if (expenseQuery.error) {
    return (
      <div className="space-y-4">
        <PageBackLink href="/dashboard/expenses" label="Back to Expenses" />
        <ErrorState message={getErrorMessage(expenseQuery.error, "Unable to load expense detail.")} />
      </div>
    );
  }

  if (!expenseQuery.data) {
    return (
      <div className="space-y-4">
        <PageBackLink href="/dashboard/expenses" label="Back to Expenses" />
        <EmptyState title="Expense Not Found" description="The requested expense could not be found." />
      </div>
    );
  }

  const expense = expenseQuery.data;
  const hasNotes = Boolean(expense.notes?.trim());

  const cancelExpense = async () => {
    setError(null);
    try {
      await updateExpense.mutateAsync({
        expenseId: expense.id,
        payload: { status: "CANCELLED", idempotencyKey: crypto.randomUUID() }
      });
    } catch (submitError: any) {
      setError(submitError?.userMessage ?? submitError?.message ?? "Unable to cancel expense.");
    }
  };

  return (
    <div className="space-y-6 pb-16">
      <PageBackLink href="/dashboard/expenses" label="Back to Expenses" />

      <header className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-slate-900">{expense.category?.name ?? "Expense"} Expense</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <span>{expense.plant?.name ?? "Plant"}</span>
            <span className="text-slate-300">•</span>
            <span>{formatDateTime(expense.expenseDate)}</span>
            <span
              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                expense.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
              }`}
            >
              {formatStatus(expense.status)}
            </span>
          </div>
        </div>

        {expense.status !== "CANCELLED" ? (
          <ButtonLoader
            className="rounded-xl border border-rose-200 bg-white px-4 py-2 text-sm font-medium text-rose-600"
            isLoading={updateExpense.isPending}
            loadingText="Cancelling..."
            onClick={cancelExpense}
          >
            Cancel Expense
          </ButtonLoader>
        ) : null}
      </header>

      {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

      <section className="grid gap-4 xl:grid-cols-[1.05fr,1.2fr]">
        <article className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-xl font-semibold text-slate-900">Expense Details</h2>
          <div className="mt-4">
            <DetailRow label="Amount" value={<span className="text-2xl">{currencyFormatter.format(Number(expense.amount ?? 0))}</span>} />
            <DetailRow label="Category" value={expense.category?.name ?? "—"} />
            <DetailRow label="Plant" value={expense.plant?.name ?? "—"} />
            <DetailRow label="Payment Method" value={formatPaymentMethod(expense.paymentMethod)} />
            <DetailRow label="Description" value={expense.paymentNotes?.trim() || "—"} />
            {hasNotes ? <DetailRow label="Notes" value={<span className="whitespace-pre-wrap font-medium text-slate-700">{expense.notes}</span>} /> : null}
            <DetailRow label="Created By" value={expense.createdByUser?.fullName ?? "—"} />
            <DetailRow label="Created On" value={formatDateTime(expense.createdAt)} />
          </div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-xl font-semibold text-slate-900">Activity History</h2>
          <div className="mt-4 space-y-4">
            {(expense.ledgers ?? []).length ? (
              (expense.ledgers ?? []).map((ledger) => (
                <div key={ledger.id} className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-semibold text-slate-900">{formatLedgerTitle(ledger.ledgerType)}</span>
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                            ledger.expenseStatus === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {formatStatus(ledger.expenseStatus)}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600">{formatLedgerDescription(ledger.ledgerType)}</p>
                    </div>
                    <div className="text-sm text-slate-500">{formatDateTime(ledger.createdAt)}</div>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Amount</div>
                      <div className="mt-1 text-sm font-semibold text-slate-900">{currencyFormatter.format(Number(ledger.amount ?? 0))}</div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Created By</div>
                      <div className="mt-1 text-sm font-semibold text-slate-900">{ledger.createdByUser?.fullName ?? expense.createdByUser?.fullName ?? "—"}</div>
                    </div>
                  </div>

                  {ledger.notes?.trim() ? (
                    <div className="mt-4 rounded-xl border border-slate-200 bg-white px-3 py-2">
                      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Notes</div>
                      <div className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{ledger.notes}</div>
                    </div>
                  ) : null}
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-500">
                No activity history available.
              </div>
            )}
          </div>
        </article>
      </section>
    </div>
  );
}
