import Link from "next/link";
import { ArrowRight, Boxes, Factory, Link2, Smartphone, Workflow } from "lucide-react";
import { PublicSiteShell } from "@/components/marketing/PublicSiteShell";
import { buildMarketingMetadata } from "@/lib/seo/site";

export const metadata = buildMarketingMetadata({
  title: "About BrickOps by JASIQ Labs",
  description: "Learn why JASIQ Labs built BrickOps for the connected production, stock, sales, payment, labour and reporting workflows of brick factories.",
  path: "/about"
});

const principles = [
  { eyebrow: "Domain first", title: "Built around brick manufacturing", text: "BrickOps starts with plant operations such as raw materials, brick-size production, damage, finished stock, sales and account histories instead of a generic ERP menu.", icon: Factory, tone: "border-orange-200 bg-orange-50/60 text-[#E9500E]" },
  { eyebrow: "Connected records", title: "One operation can update more than one business view", text: "Purchases, production, sales and payments are designed to remain connected to stock and account histories so teams do not have to reconstruct the picture later.", icon: Link2, tone: "border-emerald-200 bg-emerald-50/60 text-emerald-700" },
  { eyebrow: "Practical access", title: "Designed for plant, office and phone", text: "The public product direction is responsive and role-aware so owners, managers, accountants and operating staff can work from the devices appropriate to their responsibility.", icon: Smartphone, tone: "border-blue-200 bg-blue-50/60 text-[#3157A3]" }
] as const;

export default function AboutPage() {
  return (
    <PublicSiteShell>
      <main className="bg-[#FBFAF7]">
        <section className="relative overflow-hidden bg-[#0D1930] py-16 text-white sm:py-20 lg:py-24">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_82%_10%,rgba(233,80,14,0.30),transparent_28%),linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] [background-size:auto,44px_44px,44px_44px]" />
          <div className="relative mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <div className="max-w-4xl">
              <p className="text-xs font-bold uppercase tracking-[0.20em] text-orange-300 sm:text-sm">About BrickOps</p>
              <h1 className="mt-4 text-4xl font-bold tracking-[-0.045em] sm:text-5xl lg:text-[60px] lg:leading-[1.04]">Built around the operating reality of fly-ash brick plants.</h1>
              <p className="mt-5 max-w-3xl text-base leading-7 text-slate-300 sm:text-lg sm:leading-8">BrickOps by JASIQ Labs brings production, materials, finished stock, sales, customer/vendor accounts, labour, expenses and reporting into connected factory workflows.</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/features" className="inline-flex min-h-[52px] items-center justify-center rounded-2xl bg-[#E9500E] px-6 font-bold text-white">Explore Features <ArrowRight className="ml-2 h-4 w-4" /></Link>
                <Link href="/book-demo" className="inline-flex min-h-[52px] items-center justify-center rounded-2xl border border-white/15 bg-white/[0.05] px-6 font-bold text-white">Book a Free Demo</Link>
              </div>
            </div>
          </div>
        </section>

        <section className="py-14 sm:py-16 lg:py-20">
          <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <p className="text-xs font-bold uppercase tracking-[0.20em] text-[#D9470A] sm:text-sm">Why the product is different</p>
              <h2 className="mt-3 text-3xl font-bold tracking-[-0.035em] text-[#0F1B33] sm:text-4xl">Start from the factory workflow, not from generic software screens.</h2>
            </div>
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {principles.map(({ eyebrow, title, text, icon: Icon, tone }) => (
                <article key={title} className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_18px_50px_rgba(15,27,51,0.05)]">
                  <span className={`flex h-12 w-12 items-center justify-center rounded-2xl border ${tone}`}><Icon className="h-6 w-6" /></span>
                  <p className="mt-6 text-xs font-bold uppercase tracking-[0.16em] text-[#D9470A]">{eyebrow}</p>
                  <h3 className="mt-2 text-xl font-bold text-[#0F1B33]">{title}</h3>
                  <p className="mt-3 text-sm leading-6 text-slate-600">{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="border-y border-slate-200 bg-white py-14 sm:py-16 lg:py-20">
          <div className="mx-auto grid w-full max-w-[1100px] gap-8 px-4 sm:px-6 lg:grid-cols-[0.7fr_1.3fr] lg:items-center">
            <div>
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-[#E9500E] ring-1 ring-orange-100"><Workflow className="h-6 w-6" /></span>
              <p className="mt-5 text-xs font-bold uppercase tracking-[0.20em] text-[#D9470A]">The operating model</p>
              <h2 className="mt-3 text-3xl font-bold tracking-[-0.035em] text-[#0F1B33] sm:text-4xl">Record the work once. Let connected views follow it.</h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {["Configure plants, materials and brick sizes", "Record purchases, production, sales and payments", "Keep stock and account histories connected", "Review reports and follow-up from recorded operations"].map((item, index) => <div key={item} className="flex gap-3 rounded-[22px] border border-slate-200 bg-[#F8FAFC] p-5"><span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-[#0F1B33] text-xs font-bold text-white">{index + 1}</span><p className="pt-1 text-sm font-semibold leading-6 text-slate-700">{item}</p></div>)}
            </div>
          </div>
        </section>

        <section className="py-14 sm:py-16 lg:py-20">
          <div className="mx-auto grid w-full max-w-[1100px] gap-6 px-4 sm:px-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            <div className="rounded-[30px] border border-slate-200 bg-white p-6 shadow-[0_20px_60px_rgba(15,27,51,0.05)] sm:p-8">
              <div className="flex items-center gap-3"><Boxes className="h-6 w-6 text-emerald-700" /><p className="text-sm font-bold uppercase tracking-[0.16em] text-slate-500">BrickOps by JASIQ Labs</p></div>
              <h2 className="mt-4 text-3xl font-bold tracking-[-0.035em] text-[#0F1B33]">A clearly identified product and support relationship.</h2>
              <p className="mt-4 text-base leading-7 text-slate-600">The public product is presented as “BrickOps by JASIQ Labs” so factory teams can identify the company that develops and supports the software.</p>
            </div>
            <div className="rounded-[30px] border border-[#1D3152] bg-[#0D1930] p-6 text-white sm:p-8">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-300">See the product</p>
              <h2 className="mt-3 text-2xl font-bold">Explore the workflows or start with a focused demo.</h2>
              <div className="mt-6 grid gap-2">
                <Link href="/features" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-white px-5 text-sm font-bold text-[#0F1B33]">Explore Features</Link>
                <Link href="/book-demo" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#E9500E] px-5 text-sm font-bold text-white">Book a Free Demo</Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </PublicSiteShell>
  );
}
