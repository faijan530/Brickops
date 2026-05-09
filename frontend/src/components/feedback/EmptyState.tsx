"use client";

export function EmptyState({ title, description, actionLabel, onAction }: { title: string; description: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center">
      <p className="text-lg font-semibold text-slate-800">{title}</p>
      <p className="mt-2 text-sm text-slate-600">{description}</p>
      {actionLabel && onAction ? <button className="mt-4 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-700" onClick={onAction} type="button">{actionLabel}</button> : null}
    </div>
  );
}
