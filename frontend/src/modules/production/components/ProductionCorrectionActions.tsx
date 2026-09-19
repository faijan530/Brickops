"use client";

import { useState } from "react";
import Link from "next/link";
import { RotateCcw, Wrench } from "lucide-react";
import { productionApi, type ProductionDto } from "@/modules/production/api";
import { useAuthStore } from "@/store/auth.store";
import { getErrorMessage } from "@/utils/error";

export function ProductionCorrectionActions({
  production,
  onChanged
}: {
  production: ProductionDto;
  onChanged: () => Promise<unknown> | unknown;
}) {
  const user = useAuthStore((state) => state.user);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canReverse = user?.role?.name === "Owner" || user?.role?.name === "Manager";
  if (!canReverse) return null;

  if (production.status === "REVERSED") {
    if (production.correction) {
      return (
        <span className="inline-flex rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
          Corrected
        </span>
      );
    }
    return (
      <Link
        href={`/dashboard/production/entry?correctFrom=${production.id}`}
        className="inline-flex min-h-9 items-center gap-2 rounded-xl bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700"
      >
        <Wrench className="h-4 w-4" />
        Correct Entry
      </Link>
    );
  }

  const submit = async () => {
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      setError("Enter a clear reversal reason.");
      return;
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setError("Production reversal is online-only. Reconnect and try again.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await productionApi.reverseProduction(production.id, {
        reason: trimmed,
        idempotencyKey: crypto.randomUUID()
      });
      setOpen(false);
      setReason("");
      await onChanged();
    } catch (cause) {
      setError(getErrorMessage(cause, "Unable to reverse this production."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100"
      >
        <RotateCcw className="h-4 w-4" />
        Reverse
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/35 p-0 sm:items-center sm:p-4">
          <button
            type="button"
            aria-label="Close reversal"
            className="absolute inset-0 cursor-default"
            onClick={() => !busy && setOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
            <h3 className="text-lg font-bold text-slate-950">Reverse production?</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              This does not delete the original. BrickOps will reverse its stock and ledger effects only when the produced stock is still safely reversible.
            </p>

            <label className="mt-4 block">
              <span className="text-sm font-semibold text-slate-700">Reason *</span>
              <textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={3}
                maxLength={500}
                autoFocus
                placeholder="Example: Quantity entered incorrectly"
                className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
              />
            </label>

            {error ? (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {error}
              </div>
            ) : null}

            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => setOpen(false)}
                className="min-h-11 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void submit()}
                className="min-h-11 rounded-xl bg-rose-700 text-sm font-semibold text-white disabled:opacity-60"
              >
                {busy ? "Reversing..." : "Reverse production"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
