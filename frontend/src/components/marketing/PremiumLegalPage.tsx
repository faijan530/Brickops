import Link from "next/link";
import { ArrowLeft, ArrowUpRight, FileText, ShieldCheck } from "lucide-react";
import { PublicSiteShell } from "./PublicSiteShell";

export function PremiumLegalPage({
  eyebrow,
  title,
  updated,
  intro,
  sections
}: {
  eyebrow: string;
  title: string;
  updated: string;
  intro: string;
  sections: readonly (readonly [string, string])[];
}) {
  return (
    <PublicSiteShell>
      <main className="bg-[#FCFBF8] text-[#0F1B33]">
        <section className="relative overflow-hidden border-b border-slate-200/80 bg-white py-10 sm:py-12 lg:py-14">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_86%_10%,rgba(233,80,14,0.075),transparent_28%),radial-gradient(circle_at_12%_100%,rgba(15,118,110,0.04),transparent_24%)]" />
          <div className="relative mx-auto w-full max-w-[1180px] px-4 sm:px-6 lg:px-8">
            <Link
              href="/"
              className="inline-flex min-h-10 items-center rounded-lg text-sm font-semibold text-slate-500 transition hover:text-[#D9470A] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to BrickOps
            </Link>

            <div className="mt-5 grid gap-7 lg:grid-cols-[minmax(0,1fr)_260px] lg:items-end lg:gap-12">
              <div>
                <div className="flex items-start gap-4">
                  <span className="flex h-11 w-11 flex-none items-center justify-center rounded-2xl border border-orange-100 bg-orange-50 text-[#E9500E] shadow-[0_8px_24px_rgba(233,80,14,0.08)] sm:h-12 sm:w-12">
                    <FileText className="h-5 w-5 sm:h-6 sm:w-6" />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.21em] text-[#D9470A] sm:text-sm">{eyebrow}</p>
                    <h1 className="mt-2 text-[2.4rem] font-bold leading-[1.02] tracking-[-0.045em] text-[#0F1B33] sm:text-5xl lg:text-[3.45rem]">
                      {title}
                    </h1>
                  </div>
                </div>

                <p className="mt-5 max-w-[760px] text-[15px] leading-7 text-slate-600 sm:text-base sm:leading-8">
                  {intro}
                </p>
              </div>

              <div className="rounded-[22px] border border-slate-200 bg-[#FBFCFD] p-4 shadow-[0_14px_38px_rgba(15,27,51,0.045)] sm:p-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
                    <ShieldCheck className="h-[18px] w-[18px]" />
                  </span>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">Current notice</p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-700">Last updated {updated}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="py-8 sm:py-10 lg:py-12">
          <div className="mx-auto w-full max-w-[1180px] px-4 sm:px-6 lg:px-8">
            <details className="mb-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,27,51,0.035)] lg:hidden">
              <summary className="cursor-pointer list-none px-4 py-4 text-sm font-bold text-[#0F1B33] marker:hidden">
                On this page
              </summary>
              <ol className="grid gap-1 border-t border-slate-100 px-3 py-3 sm:grid-cols-2">
                {sections.map(([sectionTitle], index) => (
                  <li key={sectionTitle}>
                    <a
                      href={`#legal-${index + 1}`}
                      className="flex min-h-11 items-start gap-3 rounded-xl px-3 py-2.5 text-sm leading-5 text-slate-600 transition hover:bg-orange-50 hover:text-[#D9470A]"
                    >
                      <span className="mt-0.5 text-[11px] font-bold text-[#E9500E]">{String(index + 1).padStart(2, "0")}</span>
                      <span>{sectionTitle}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </details>

            <div className="grid gap-7 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10">
              <aside className="hidden lg:block">
                <div className="sticky top-28 rounded-[24px] border border-slate-200 bg-white p-4 shadow-[0_16px_44px_rgba(15,27,51,0.045)]">
                  <div className="border-b border-slate-100 px-2 pb-3 pt-1">
                    <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">On this page</p>
                    <p className="mt-1 text-xs leading-5 text-slate-500">Jump directly to a section.</p>
                  </div>
                  <ol className="mt-2 space-y-1">
                    {sections.map(([sectionTitle], index) => (
                      <li key={sectionTitle}>
                        <a
                          href={`#legal-${index + 1}`}
                          className="group flex items-start gap-3 rounded-xl px-2.5 py-2.5 text-[13px] leading-5 text-slate-600 transition hover:bg-orange-50 hover:text-[#D9470A]"
                        >
                          <span className="mt-0.5 flex h-5 min-w-5 items-center justify-center rounded-md bg-slate-50 text-[10px] font-bold text-slate-400 transition group-hover:bg-white group-hover:text-[#E9500E]">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <span>{sectionTitle}</span>
                        </a>
                      </li>
                    ))}
                  </ol>
                </div>
              </aside>

              <article className="space-y-4 sm:space-y-5">
                {sections.map(([sectionTitle, body], index) => (
                  <section
                    id={`legal-${index + 1}`}
                    key={sectionTitle}
                    className="scroll-mt-28 rounded-[24px] border border-slate-200 bg-white p-5 shadow-[0_12px_34px_rgba(15,27,51,0.035)] sm:p-7 lg:p-8"
                  >
                    <div className="grid gap-4 sm:grid-cols-[42px_minmax(0,1fr)] sm:gap-5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-[11px] font-bold text-[#E9500E] ring-1 ring-orange-100 sm:h-10 sm:w-10">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <div>
                        <h2 className="text-xl font-bold leading-tight tracking-[-0.025em] text-[#0F1B33] sm:text-[1.45rem]">
                          {sectionTitle}
                        </h2>
                        <p className="mt-3 max-w-[72ch] text-[15px] leading-7 text-slate-600 sm:text-base sm:leading-8">
                          {body}
                        </p>
                      </div>
                    </div>
                  </section>
                ))}
              </article>
            </div>
          </div>
        </section>

        <section className="pb-10 pt-1 sm:pb-12 lg:pb-14">
          <div className="mx-auto w-full max-w-[1180px] px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-5 overflow-hidden rounded-[26px] bg-[#0F1B33] px-5 py-6 shadow-[0_22px_60px_rgba(15,27,51,0.14)] sm:flex-row sm:items-center sm:justify-between sm:px-7 lg:px-8">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-orange-300">Need clarification?</p>
                <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-300 sm:text-[15px]">
                  Questions about this document or BrickOps commercial arrangements?
                </p>
              </div>
              <Link
                href="/contact"
                className="inline-flex min-h-12 flex-none items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-[#0F1B33] transition hover:-translate-y-0.5 hover:bg-orange-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/30"
              >
                Contact BrickOps
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>
    </PublicSiteShell>
  );
}
