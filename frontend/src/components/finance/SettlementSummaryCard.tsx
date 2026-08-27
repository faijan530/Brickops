import React from "react";

function formatMoney(amount: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(amount || 0);
}

interface SettlementSummaryCardProps {
  totalAmount?: number;
  grandTotal?: number;
  advanceApplied: number;
  paidOrReceivedNow?: number;
  receivedNow?: number;
  remainingDue: number;
  mode?: "PURCHASE" | "SALE";
}

export function SettlementSummaryCard({
  totalAmount,
  grandTotal,
  advanceApplied,
  paidOrReceivedNow,
  receivedNow,
  remainingDue,
  mode = "PURCHASE"
}: SettlementSummaryCardProps) {
  const normalizedTotal = totalAmount ?? grandTotal ?? 0;
  const normalizedNow = paidOrReceivedNow ?? receivedNow ?? 0;
  const isPurchase = mode === "PURCHASE";
  const nowLabel = isPurchase ? "Paid Now" : "Received Now";
  const dueLabel = isPurchase ? "Due" : "Customer Due";
  const advanceLabel = "Advance Used";

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Settlement Breakdown</span>
        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
          {advanceApplied > 0 ? "Advance Used" : "Standard Flow"}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
        <div className="bg-white p-2.5 rounded-xl border border-slate-200 space-y-0.5">
          <span className="text-slate-500 font-medium block">Total Amount</span>
          <span className="text-sm font-bold text-slate-900 font-mono">{formatMoney(normalizedTotal)}</span>
        </div>

        <div className={`p-2.5 rounded-xl border space-y-0.5 ${advanceApplied > 0 ? "bg-amber-50/80 border-amber-200 text-amber-900" : "bg-white border-slate-200 text-slate-500"}`}>
          <span className="font-medium block truncate" title={advanceLabel}>{advanceLabel}</span>
          <span className="text-sm font-bold font-mono">{formatMoney(advanceApplied)}</span>
        </div>

        <div className="bg-white p-2.5 rounded-xl border border-slate-200 space-y-0.5">
          <span className="text-slate-500 font-medium block">{nowLabel}</span>
          <span className="text-sm font-bold text-emerald-700 font-mono">{formatMoney(normalizedNow)}</span>
        </div>

        <div className="bg-white p-2.5 rounded-xl border border-slate-200 space-y-0.5">
          <span className="text-slate-500 font-medium block">{dueLabel}</span>
          <span className={`text-sm font-bold font-mono ${remainingDue > 0 ? "text-rose-600" : "text-slate-700"}`}>
            {formatMoney(remainingDue)}
          </span>
        </div>
      </div>
    </div>
  );
}
