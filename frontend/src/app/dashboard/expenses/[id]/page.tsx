"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { EmptyState, ErrorState } from "@/components/feedback";
import { ButtonLoader, TableSkeleton } from "@/components/ui/loading";
import { useExpenseById, useUpdateExpense } from "@/modules/expense/hooks";
import { getErrorMessage } from "@/utils/error";
import { PageBackLink } from "@/components/dashboard/navigation/PageBackLink";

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
    return <div className="space-y-4"><PageBackLink href="/dashboard/expenses" label="Back to Expenses" /><ErrorState message={getErrorMessage(expenseQuery.error, "Unable to load expense detail.")} /></div>;
  }

  if (!expenseQuery.data) {
    return <div className="space-y-4"><PageBackLink href="/dashboard/expenses" label="Back to Expenses" /><EmptyState title="Expense Not Found" description="The requested expense could not be found." /></div>;
  }

  const expense = expenseQuery.data;

  const cancelExpense = async () => {
    setError(null);
    try {
      await updateExpense.mutateAsync({ expenseId: expense.id, payload: { status: "CANCELLED", idempotencyKey: crypto.randomUUID() } });
    } catch (submitError: any) {
      setError(submitError?.userMessage ?? submitError?.message ?? "Unable to cancel expense.");
    }
  };

  return (
    <div className="space-y-6 pb-16">
      <PageBackLink href="/dashboard/expenses" label="Back to Expenses" />
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-slate-900">{expense.category?.name ?? "Expense"} Detail</h1>
          <p className="mt-1 text-sm text-slate-600">
            {expense.plant?.name ?? "Plant"} • {new Date(expense.expenseDate).toLocaleString()} • {expense.status}
          </p>
        </div>
        <div className="flex gap-2">
          {expense.status !== "CANCELLED" ? (
            <ButtonLoader className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-medium text-white" isLoading={updateExpense.isPending} loadingText="Cancelling..." onClick={cancelExpense}>
              Cancel Expense
            </ButtonLoader>
          ) : null}
        </div>
      </header>

      {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

      <section className="grid gap-4 xl:grid-cols-[0.9fr,1.1fr]">
        <article className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-lg font-semibold text-slate-900">Expense Snapshot</h2>
          <div className="mt-3 space-y-2 text-sm text-slate-700">
            <p>Amount: <strong>Rs. {Number(expense.amount).toLocaleString()}</strong></p>
            <p>Category: <strong>{expense.category?.name ?? "-"}</strong></p>
            <p>Plant: <strong>{expense.plant?.name ?? "-"}</strong></p>
            <p>Payment Method: <strong>{expense.paymentMethod ?? "Not specified"}</strong></p>
            <p>Payment Notes: <strong>{expense.paymentNotes ?? "-"}</strong></p>
            <p>Notes: <strong>{expense.notes ?? "-"}</strong></p>
            <p>Created By: <strong>{expense.createdByUser?.fullName ?? "-"}</strong></p>
          </div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-lg font-semibold text-slate-900">Immutable Ledger</h2>
          <div className="mt-3 space-y-3">
            {(expense.ledgers ?? []).map((ledger) => (
              <div key={ledger.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-slate-900">{ledger.ledgerType}</span>
                  <span className="text-slate-500">{new Date(ledger.createdAt).toLocaleString()}</span>
                </div>
                <p className="mt-1 text-sm text-slate-700">Amount: Rs. {Number(ledger.amount).toLocaleString()}</p>
                <p className="text-xs text-slate-500">Status: {ledger.expenseStatus}</p>
                {ledger.notes ? <p className="mt-2 text-sm text-slate-600">{ledger.notes}</p> : null}
              </div>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}
