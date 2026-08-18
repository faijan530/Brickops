export default function MarketingLoading() {
  return (
    <main className="relative flex min-h-[70vh] items-center justify-center overflow-hidden bg-[#FBFAF7] px-6 py-24">
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(233,80,14,0.08),transparent_28%)]" />
      <div className="relative w-full max-w-xl rounded-[30px] border border-slate-200 bg-white p-8 text-center shadow-[0_24px_70px_rgba(15,27,51,0.08)]">
        <div className="mx-auto h-10 w-10 animate-pulse rounded-2xl bg-orange-100 ring-1 ring-orange-200" />
        <p className="mt-5 text-xs font-bold uppercase tracking-[0.20em] text-[#D9470A]">Loading BrickOps</p>
        <h1 className="mt-3 text-3xl font-bold tracking-[-0.035em] text-[#0F1B33]">Preparing the public website</h1>
        <p className="mt-3 text-base leading-7 text-slate-600">The marketing experience is loading. If this takes unusually long, refresh the page and try again.</p>
      </div>
    </main>
  );
}
