import { Boxes, Factory, HandCoins, ShieldCheck } from "lucide-react";
import { DeferredDemoLeadForm } from "@/components/marketing/DeferredMarketingWidgets";
import { PublicSiteShell } from "@/components/marketing/PublicSiteShell";
import { buildMarketingMetadata } from "@/lib/seo/site";

export const metadata = buildMarketingMetadata({
  title: "Book a Free BrickOps Demo | Brick Factory Management Software",
  description: "Request a BrickOps demo for your brick factory. Share only basic contact and factory context so the walkthrough can focus on your operations.",
  path: "/book-demo"
});

const demoAreas = [
  { title: "Production", text: "Daily output, brick sizes, material consumption and damage.", icon: Factory, tone: "bg-orange-50 text-[#E9500E]" },
  { title: "Stock & operations", text: "Raw materials, purchases, finished stock, labour and expenses.", icon: Boxes, tone: "bg-emerald-50 text-emerald-700" },
  { title: "Accounts", text: "Sales, customer dues, vendor payables, advances and payments.", icon: HandCoins, tone: "bg-blue-50 text-[#3157A3]" }
] as const;

export default function BookDemoPage() {
  return (
    <PublicSiteShell>
      <main className="relative overflow-hidden bg-[#F6F7F4]">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_10%_10%,rgba(233,80,14,0.09),transparent_24%),radial-gradient(circle_at_92%_24%,rgba(5,150,105,0.08),transparent_25%)]" />
        <section className="relative mx-auto grid w-full max-w-[1240px] gap-7 px-4 py-10 sm:px-6 sm:py-12 lg:grid-cols-[0.88fr_1.12fr] lg:items-start lg:gap-9 lg:px-8 lg:py-14">
          <div className="lg:sticky lg:top-28">
            <p className="text-xs font-bold uppercase tracking-[0.20em] text-[#D9470A] sm:text-sm">Free product walkthrough</p>
            <h1 className="mt-3 text-4xl font-bold tracking-[-0.045em] text-[#0F1B33] sm:text-5xl lg:text-[54px] lg:leading-[1.05]">See BrickOps through the workflows that matter to your plant.</h1>
            <p className="mt-4 text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">Tell us how many plants you manage and what you want to understand. You do not need to send operational records just to request a walkthrough.</p>

            <div className="mt-6 grid gap-3">
              {demoAreas.map(({ title, text, icon: Icon, tone }) => <div key={title} className="flex gap-4 rounded-[22px] border border-slate-200 bg-white p-4 shadow-[0_12px_32px_rgba(15,27,51,0.04)]"><span className={`flex h-10 w-10 flex-none items-center justify-center rounded-xl ${tone}`}><Icon className="h-5 w-5" /></span><div><h2 className="font-bold text-[#0F1B33]">{title}</h2><p className="mt-1 text-sm leading-6 text-slate-600">{text}</p></div></div>)}
            </div>

            <div className="mt-5 rounded-[22px] border border-emerald-200 bg-emerald-50/70 p-4">
              <div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 h-5 w-5 flex-none text-emerald-700" /><div><p className="font-bold text-[#0F1B33]">Keep sensitive factory data out of the enquiry.</p><p className="mt-1 text-sm leading-6 text-slate-600">GSTIN, customer lists, detailed financial data and production records are not required to request a demo.</p></div></div>
            </div>
          </div>

          <div className="rounded-[34px] border border-slate-200 bg-white/70 p-3 shadow-[0_30px_90px_rgba(15,27,51,0.10)] backdrop-blur sm:p-4">
            <div className="px-2 pb-3 pt-2 sm:px-3">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#D9470A]">Request your walkthrough</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0F1B33]">Give us only the context needed to make the demo useful.</h2>
            </div>
            <DeferredDemoLeadForm />
          </div>
        </section>
      </main>
    </PublicSiteShell>
  );
}
