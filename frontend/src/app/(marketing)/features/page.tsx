import Link from "next/link";
import { ArrowRight, BarChart3, Boxes, Factory, HandCoins, ReceiptIndianRupee, UsersRound, WalletCards, type LucideIcon } from "lucide-react";
import { PublicSiteShell } from "@/components/marketing/PublicSiteShell";
import { publicFeatures } from "@/modules/marketing/public-content";
import { buildMarketingMetadata } from "@/lib/seo/site";

export const metadata = buildMarketingMetadata({
  title: "BrickOps Features - Production, Inventory, Sales, Labour & Reports",
  description: "Explore BrickOps features for brick production, raw material inventory, sales and billing, customer and vendor accounts, labour, expenses and management reporting.",
  path: "/features"
});

const icons: Record<string, LucideIcon> = {
  "production-management": Factory,
  "inventory-management": Boxes,
  "sales-and-billing": WalletCards,
  "customer-vendor-ledgers": HandCoins,
  "labour-management": UsersRound,
  "expense-management": ReceiptIndianRupee,
  "reports-dashboard": BarChart3
};

const tones = [
  { card: "border-orange-200 bg-[linear-gradient(145deg,#fffaf5_0%,#ffffff_78%)]", icon: "bg-orange-50 text-[#E9500E] ring-orange-100", line: "bg-orange-300" },
  { card: "border-emerald-200 bg-[linear-gradient(145deg,#f4fff9_0%,#ffffff_78%)]", icon: "bg-emerald-50 text-emerald-700 ring-emerald-100", line: "bg-emerald-300" },
  { card: "border-blue-200 bg-[linear-gradient(145deg,#f5f8ff_0%,#ffffff_78%)]", icon: "bg-blue-50 text-[#3157A3] ring-blue-100", line: "bg-blue-300" }
] as const;

export default function FeaturesPage() {
  return (
    <PublicSiteShell>
      <main className="bg-[#FBFAF7]">
        <section className="relative overflow-hidden border-b border-slate-200 py-16 sm:py-20 lg:py-24">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_18%_20%,rgba(233,80,14,0.10),transparent_26%),radial-gradient(circle_at_85%_30%,rgba(5,150,105,0.08),transparent_26%)]" />
          <div className="relative mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-4xl text-center">
              <p className="text-xs font-bold uppercase tracking-[0.20em] text-[#D9470A] sm:text-sm">BrickOps product</p>
              <h1 className="mt-4 text-4xl font-bold tracking-[-0.045em] text-[#0F1B33] sm:text-5xl lg:text-[60px] lg:leading-[1.04]">Connected workflows for the work your fly-ash brick plant already does.</h1>
              <p className="mx-auto mt-5 max-w-3xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">Production, materials, stock, sales, accounts, labour, expenses and reports — presented only from capabilities that are already supported in BrickOps.</p>
            </div>

            <div className="mx-auto mt-8 grid max-w-4xl grid-cols-2 gap-3 rounded-[26px] border border-slate-200 bg-white/85 p-4 shadow-[0_18px_50px_rgba(15,27,51,0.06)] backdrop-blur sm:grid-cols-4">
              {["Factory-specific", "Plant-level", "Role-aware", "Connected history"].map((item) => <div key={item} className="text-center text-xs font-bold text-slate-600 sm:text-sm">{item}</div>)}
            </div>
          </div>
        </section>

        <section className="py-14 sm:py-16 lg:py-20">
          <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {publicFeatures.map((feature, index) => {
                const Icon = icons[feature.slug] ?? Boxes;
                const tone = tones[index % tones.length];
                return (
                  <Link key={feature.slug} href={`/features/${feature.slug}`} className={`group relative overflow-hidden rounded-[28px] border p-6 shadow-[0_18px_50px_rgba(15,27,51,0.05)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_28px_70px_rgba(15,27,51,0.10)] ${tone.card}`}>
                    <div className="flex items-start justify-between gap-4">
                      <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ring-1 ${tone.icon}`}><Icon className="h-6 w-6 stroke-[1.8]" /></span>
                      <span className="text-xs font-bold text-slate-400">0{index + 1}</span>
                    </div>
                    <p className="mt-6 text-xs font-bold uppercase tracking-[0.16em] text-[#D9470A]">{feature.eyebrow}</p>
                    <h2 className="mt-2 text-2xl font-bold tracking-[-0.025em] text-[#0F1B33]">{feature.title}</h2>
                    <p className="mt-3 text-sm leading-6 text-slate-600">{feature.description}</p>
                    <div className="mt-5 h-px w-full bg-slate-200" />
                    <div className="mt-4 space-y-2 text-sm text-slate-600">
                      {feature.capabilities.slice(0, 3).map((item) => <div key={item} className="flex items-center gap-2"><span className={`h-1.5 w-1.5 rounded-full ${tone.line}`} />{item}</div>)}
                    </div>
                    <span className="mt-6 inline-flex items-center text-sm font-bold text-[#D9470A]">Explore workflow <ArrowRight className="ml-2 h-4 w-4 transition group-hover:translate-x-1" /></span>
                  </Link>
                );
              })}

              <div className="flex min-h-[330px] flex-col justify-between rounded-[28px] border border-[#1D3152] bg-[#0D1930] p-6 text-white shadow-[0_22px_60px_rgba(13,25,48,0.16)]">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-300">Not sure where to start?</p>
                  <h2 className="mt-3 text-2xl font-bold tracking-tight">Walk through the workflows that matter to your plant.</h2>
                  <p className="mt-3 text-sm leading-6 text-slate-300">A demo can focus on production, stock, dues, labour, expenses or reporting without requiring sensitive factory data in advance.</p>
                </div>
                <div className="mt-6 grid gap-2">
                  <Link href="/book-demo" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#E9500E] px-5 text-sm font-bold text-white">Book a Free Demo <ArrowRight className="ml-2 h-4 w-4" /></Link>
                  <Link href="/register?plan=FREE" className="inline-flex min-h-11 items-center justify-center text-sm font-bold text-slate-300 hover:text-white">Or start FREE now</Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </PublicSiteShell>
  );
}
