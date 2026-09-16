"use client";

import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { PlusCircle, WalletCards, X } from "lucide-react";
import { useAddCashierFunds, useCashiers, useCashierSummary } from "@/modules/cashier/hooks";
import type { CashierFundingSourceType } from "@/modules/cashier/api";
import { errorMapper } from "@/utils/error";
import { useAuthStore } from "@/store/auth.store";

const SOURCE_OPTIONS: Array<{
  value: CashierFundingSourceType;
  label: string;
  sourceLabel: string;
  help: string;
}> = [
  {
    value: "OWNER_CONTRIBUTION",
    label: "Owner / Partner Funds",
    sourceLabel: "Provided By",
    help: "Personal or partner money introduced for plant operations."
  },
  {
    value: "LOAN_RECEIVED",
    label: "Borrowed Money",
    sourceLabel: "Borrowed From",
    help: "Money borrowed from a person or organisation."
  },
  {
    value: "ACCOUNT_TRANSFER",
    label: "Transfer from Business Account",
    sourceLabel: "Account / Source Name",
    help: "Business money moved into this Cashier account."
  },
  {
    value: "OTHER_RECEIPT",
    label: "Other Source",
    sourceLabel: "Received From",
    help: "Another legitimate non-sales receipt. Remarks are required."
  }
];

const getToday = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function CashiersLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const cashierId = useMemo(() => {
    const match = pathname.match(/^\/dashboard\/cashiers\/([0-9a-fA-F-]+)\/?$/);
    return match?.[1] ?? "";
  }, [pathname]);

  const userRole = useAuthStore((state) => state.user?.role?.name);
  const canAddFunds = userRole === "Owner" || userRole === "Manager";

  const { data: cashiers } = useCashiers();
  const { data: summary } = useCashierSummary(cashierId);
  const cashier = cashiers?.find((item) => item.id === cashierId);

  return (
    <>
      {cashierId && cashier?.isActive && canAddFunds ? (
        <CashierFundingPanel
          cashierId={cashierId}
          cashierName={cashier.user.fullName}
          currentBalance={summary?.currentBalance ?? "0"}
          totalFundsAdded={summary?.totalFundsAdded ?? "0"}
        />
      ) : null}
      {children}
    </>
  );
}

function CashierFundingPanel({
  cashierId,
  cashierName,
  currentBalance,
  totalFundsAdded
}: {
  cashierId: string;
  cashierName: string;
  currentBalance: string;
  totalFundsAdded: string;
}) {
  const [open, setOpen] = useState(false);
  const [sourceType, setSourceType] = useState<CashierFundingSourceType>("OWNER_CONTRIBUTION");
  const [sourceName, setSourceName] = useState("");
  const [amount, setAmount] = useState("");
  const [transactionDate, setTransactionDate] = useState(getToday());
  const [referenceNumber, setReferenceNumber] = useState("");
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const mutation = useAddCashierFunds();

  const selectedSource = SOURCE_OPTIONS.find((item) => item.value === sourceType) ?? SOURCE_OPTIONS[0];
  const amountNumber = Number(amount) || 0;
  const projectedBalance = Number(currentBalance || 0) + amountNumber;

  const openModal = () => {
    setError("");
    setIdempotencyKey(crypto.randomUUID());
    setOpen(true);
  };

  const closeModal = () => {
    if (mutation.isPending) return;
    setOpen(false);
    setError("");
  };

  const resetForm = () => {
    setSourceType("OWNER_CONTRIBUTION");
    setSourceName("");
    setAmount("");
    setTransactionDate(getToday());
    setReferenceNumber("");
    setRemarks("");
    setIdempotencyKey("");
    setError("");
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    if (!sourceName.trim()) {
      setError(`${selectedSource.sourceLabel} is required.`);
      return;
    }
    if (!Number.isFinite(amountNumber) || amountNumber <= 0) {
      setError("Amount must be greater than zero.");
      return;
    }
    if (sourceType === "OTHER_RECEIPT" && !remarks.trim()) {
      setError("Remarks are required for Other Source.");
      return;
    }

    const requestKey = idempotencyKey || crypto.randomUUID();
    if (!idempotencyKey) setIdempotencyKey(requestKey);

    try {
      await mutation.mutateAsync({
        cashierId,
        payload: {
          sourceType,
          sourceName: sourceName.trim(),
          amount: amountNumber,
          transactionDate: new Date(`${transactionDate}T12:00:00.000Z`).toISOString(),
          referenceNumber: referenceNumber.trim() || undefined,
          remarks: remarks.trim() || undefined,
          idempotencyKey: requestKey
        }
      });
      setOpen(false);
      resetForm();
    } catch (err: unknown) {
      setError(errorMapper(err).userMessage);
    }
  };

  return (
    <>
      <section className="mb-4 flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-white p-2 text-emerald-700 shadow-sm ring-1 ring-emerald-100">
            <WalletCards className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Cash Funding</p>
            <p className="mt-0.5 text-xs text-slate-600">
              External funds added: <span className="font-semibold text-slate-800">{formatMoney(totalFundsAdded)}</span>.
              These credits increase cash in hand but are not customer collections.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openModal}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          Add Funds
        </button>
      </section>

      {open ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cashier-add-funds-title"
        >
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-100 bg-white px-5 py-4">
              <div>
                <h2 id="cashier-add-funds-title" className="text-xl font-bold text-slate-900">Add Funds</h2>
                <p className="mt-1 text-sm text-slate-500">Add non-sales money to {cashierName}&apos;s Cashier Account.</p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                disabled={mutation.isPending}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
                aria-label="Close Add Funds"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={submit} className="space-y-4 p-5">
              {error ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-700">
                  {error}
                </div>
              ) : null}

              <label className="block text-sm font-medium text-slate-700">
                Where did this money come from?
                <select
                  value={sourceType}
                  onChange={(event) => setSourceType(event.target.value as CashierFundingSourceType)}
                  className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                >
                  {SOURCE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
                <span className="mt-1 block text-xs font-normal text-slate-500">{selectedSource.help}</span>
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium text-slate-700">
                  Amount (₹)
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    max="999999999999.99"
                    step="0.01"
                    required
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder="e.g. 50000"
                    className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                  />
                </label>

                <label className="block text-sm font-medium text-slate-700">
                  Transaction Date
                  <input
                    type="date"
                    required
                    value={transactionDate}
                    onChange={(event) => setTransactionDate(event.target.value)}
                    className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                  />
                </label>
              </div>

              <label className="block text-sm font-medium text-slate-700">
                {selectedSource.sourceLabel}
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={sourceName}
                  onChange={(event) => setSourceName(event.target.value)}
                  placeholder={sourceType === "LOAN_RECEIVED" ? "e.g. Rajesh Kumar" : "Enter source name"}
                  className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                />
              </label>

              <label className="block text-sm font-medium text-slate-700">
                Reference Number <span className="font-normal text-slate-400">(optional)</span>
                <input
                  type="text"
                  maxLength={100}
                  value={referenceNumber}
                  onChange={(event) => setReferenceNumber(event.target.value)}
                  placeholder="Receipt, transfer or loan reference"
                  className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                />
              </label>

              <label className="block text-sm font-medium text-slate-700">
                Remarks {sourceType === "OTHER_RECEIPT" ? <span className="text-rose-600">*</span> : <span className="font-normal text-slate-400">(optional)</span>}
                <textarea
                  required={sourceType === "OTHER_RECEIPT"}
                  maxLength={1000}
                  rows={3}
                  value={remarks}
                  onChange={(event) => setRemarks(event.target.value)}
                  placeholder="Purpose or additional context"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                />
              </label>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
                <p className="font-semibold text-slate-800">Transaction impact</p>
                <div className="mt-2 grid gap-1.5 text-xs text-slate-600 sm:grid-cols-2">
                  <p>Current cash: <span className="font-semibold text-slate-800">{formatMoney(currentBalance)}</span></p>
                  <p>Cash after entry: <span className="font-semibold text-emerald-700">{formatMoney(projectedBalance)}</span></p>
                  <p className="sm:col-span-2">Customer collections / revenue: <span className="font-semibold text-slate-800">No impact</span></p>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={mutation.isPending}
                  className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={mutation.isPending}
                  className="min-h-11 rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {mutation.isPending ? "Adding Funds..." : "Add Funds"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}

function formatMoney(amount: string | number) {
  const numeric = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(numeric)) return "₹0.00";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR"
  }).format(numeric);
}
