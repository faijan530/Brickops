"use client";

export default function MarketingError({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="relative flex min-h-[70vh] items-center justify-center overflow-hidden bg-[#FBFAF7] px-6 py-24">
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(239,68,68,0.07),transparent_28%)]" />
      <div className="relative w-full max-w-xl rounded-[30px] border border-red-200 bg-white p-8 text-center shadow-[0_24px_70px_rgba(15,27,51,0.08)]">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-red-50 text-lg font-bold text-red-600 ring-1 ring-red-100">!</div>
        <p className="mt-5 text-xs font-bold uppercase tracking-[0.20em] text-red-600">Public website unavailable</p>
        <h1 className="mt-3 text-3xl font-bold tracking-[-0.035em] text-[#0F1B33]">We could not load this BrickOps page</h1>
        <p className="mt-3 text-base leading-7 text-slate-600">{error.message || "An unexpected error occurred while rendering the marketing website."}</p>
        <button className="mt-6 inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#E9500E] px-6 text-sm font-bold text-white shadow-[0_14px_34px_rgba(233,80,14,0.20)]" onClick={reset} type="button">Try again</button>
      </div>
    </main>
  );
}
