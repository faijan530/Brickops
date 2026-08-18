import Link from "next/link";
import { ArrowLeft, FileText, ShieldCheck } from "lucide-react";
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
      <main className="bg-[#FBFAF7]">
        <section className="relative overflow-hidden border-b border-slate-200 py-14 sm:py-16 lg:py-20">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_85%_12%,rgba(233,80,14,0.08),transparent_26%)]" />
          <div className="relative mx-auto w-full max-w-[980px] px-4 sm:px-6">
            <Link href="/" className="inline-flex min-h-11 items-center text-sm font-bold text-slate-600 hover:text-[#D9470A]"><ArrowLeft className="mr-2 h-4 w-4" />Back to BrickOps</Link>
            <div className="mt-5 flex items-start gap-4">
              <span className="flex h-12 w-12 flex-none items-center justify-center rounded-2xl bg-orange-50 text-[#E9500E] ring-1 ring-orange-100"><FileText className="h-6 w-6" /></span>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.20em] text-[#D9470A] sm:text-sm">{eyebrow}</p>
                <h1 className="mt-2 text-4xl font-bold tracking-[-0.04em] text-[#0F1B33] sm:text-5xl">{title}</h1>
              </div>
            </div>
            <p className="mt-5 max-w-3xl text-base leading-7 text-slate-600">{intro}</p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-500"><ShieldCheck className="h-4 w-4 text-emerald-600" />Last updated {updated}</div>
          </div>
        </section>

        <section className="py-12 sm:py-14 lg:py-16">
          <div className="mx-auto grid w-full max-w-[980px] gap-6 px-4 sm:px-6 lg:grid-cols-[220px_1fr] lg:gap-10">
            <aside className="hidden lg:block">
              <div className="sticky top-28 rounded-[24px] border border-slate-200 bg-white p-5 shadow-[0_14px_40px_rgba(15,27,51,0.04)]">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">On this page</p>
                <ol className="mt-4 space-y-3 text-sm text-slate-600">
                  {sections.map(([sectionTitle], index) => <li key={sectionTitle}><a href={`#legal-${index + 1}`} className="transition hover:text-[#D9470A]">{index + 1}. {sectionTitle}</a></li>)}
                </ol>
              </div>
            </aside>

            <article className="overflow-hidden rounded-[30px] border border-slate-200 bg-white shadow-[0_22px_60px_rgba(15,27,51,0.05)]">
              {sections.map(([sectionTitle, body], index) => (
                <section id={`legal-${index + 1}`} key={sectionTitle} className={`scroll-mt-28 p-6 sm:p-8 ${index > 0 ? "border-t border-slate-200" : ""}`}>
                  <div className="flex gap-4">
                    <span className="mt-0.5 text-xs font-bold text-[#E9500E]">{String(index + 1).padStart(2, "0")}</span>
                    <div>
                      <h2 className="text-xl font-bold tracking-tight text-[#0F1B33] sm:text-2xl">{sectionTitle}</h2>
                      <p className="mt-3 text-base leading-8 text-slate-600">{body}</p>
                    </div>
                  </div>
                </section>
              ))}
            </article>
          </div>
        </section>

        <section className="border-t border-slate-200 bg-white py-10">
          <div className="mx-auto flex w-full max-w-[980px] flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="text-sm text-slate-500">Questions about this document or BrickOps commercial arrangements?</p>
            <Link href="/contact" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-[#0F1B33]">Contact BrickOps</Link>
          </div>
        </section>
      </main>
    </PublicSiteShell>
  );
}
