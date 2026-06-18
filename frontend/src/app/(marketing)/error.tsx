"use client";

export default function MarketingError({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl items-center justify-center px-6 py-24">
      <div className="max-w-xl rounded-[28px] border border-red-200 bg-white p-8 text-center shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-red-600">Homepage unavailable</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#0F172A]">We could not load the BrickOps homepage</h1>
        <p className="mt-3 text-base leading-7 text-slate-600">
          {error.message || "An unexpected error occurred while rendering the marketing website."}
        </p>
        <button className="onboard-btn-primary mt-6 inline-flex items-center justify-center" onClick={reset} type="button">
          Try again
        </button>
      </div>
    </main>
  );
}
