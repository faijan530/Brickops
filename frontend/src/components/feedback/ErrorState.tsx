"use client";

export function ErrorState({ title = "We couldn't complete this", message, onRetry }: { title?: string; message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800">
      <p className="text-base font-semibold">{title}</p>
      <p className="mt-1 text-sm">{message}</p>
      {onRetry ? <button className="mt-3 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-sm" onClick={onRetry} type="button">Try again</button> : null}
    </div>
  );
}
