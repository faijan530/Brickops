"use client";

export function RetryState({ message = "Unable to load data", onRetry }: { message?: string; onRetry: () => void }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-700">{message}</p>
      <button className="mt-3 rounded-lg bg-[#C2410C] px-3 py-2 text-sm font-semibold text-white" onClick={onRetry} type="button">Try again</button>
    </div>
  );
}
