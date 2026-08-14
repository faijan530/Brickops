import React, { useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { useReverseAdvanceSettlement } from "@/modules/advance-settlement/hooks";
import { getErrorMessage } from "@/utils/error";

function formatMoney(amount: number | string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(amount) || 0);
}

interface ReverseAdvanceSettlementModalProps {
  isOpen: boolean;
  onClose: () => void;
  settlementId: string;
  settledAmount: number | string;
  partyName: string;
  referenceInvoice?: string;
  mode: "VENDOR" | "CUSTOMER";
  onSuccess?: () => void;
}

export function ReverseAdvanceSettlementModal({
  isOpen,
  onClose,
  settlementId,
  settledAmount,
  partyName,
  referenceInvoice,
  mode,
  onSuccess
}: ReverseAdvanceSettlementModalProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const reverseMutation = useReverseAdvanceSettlement();

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError("Reason for reversal is required.");
      return;
    }

    setError(null);
    try {
      await reverseMutation.mutateAsync({ id: settlementId, reason: reason.trim() });
      setReason("");
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to reverse advance settlement."));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" onClick={onClose} role="dialog">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-xl font-bold text-slate-900">Reverse Advance Settlement</h3>
          <button
            type="button"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            onClick={onClose}
            disabled={reverseMutation.isPending}
          >
            Close
          </button>
        </div>

        {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">{error}</div> : null}

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-500 font-medium">{mode === "VENDOR" ? "Vendor" : "Customer"}:</span>
            <span className="font-bold text-slate-900">{partyName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500 font-medium">Settlement Amount:</span>
            <span className="font-bold text-amber-700 font-mono">{formatMoney(settledAmount)}</span>
          </div>
          {referenceInvoice ? (
            <div className="flex justify-between">
              <span className="text-slate-500 font-medium">Related Reference:</span>
              <span className="font-semibold text-slate-800">{referenceInvoice}</span>
            </div>
          ) : null}
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 flex gap-2 text-xs text-amber-800">
          <AlertTriangle className="h-5 w-5 flex-shrink-0 text-amber-600" />
          <span>
            Reversing this advance settlement will restore <strong>{formatMoney(settledAmount)}</strong> back to available advance and reopen the outstanding balance on the related transaction. No new cash movement will be created.
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1" htmlFor="reversal-reason-field">
              Reason for Reversal <span className="text-rose-600">*</span>
            </label>
            <textarea
              id="reversal-reason-field"
              className="w-full min-h-[90px] rounded-xl border border-slate-300 p-3 text-xs text-slate-900 focus:border-amber-500 focus:ring-amber-500"
              placeholder="Provide a mandatory reason for reversing this settlement..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={reverseMutation.isPending}
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              className="onboard-btn-secondary"
              onClick={onClose}
              disabled={reverseMutation.isPending}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="onboard-btn-primary bg-rose-600 border-rose-600 hover:bg-rose-700 text-white flex items-center gap-2"
              disabled={reverseMutation.isPending || !reason.trim()}
            >
              {reverseMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>{reverseMutation.isPending ? "Reversing..." : "Confirm Reversal"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
