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
        <section className="relative mx-auto grid w-full max-w-[1240px] gap-6 px-3.5 py-6 sm:px-6 sm:py-10 lg:grid-cols-[0.88fr_1.12fr] lg:items-start lg:gap-9 lg:px-8 lg:py-14">
          <div className="lg:sticky lg:top-28">
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.18em] text-[#D9470A]">Free product walkthrough</p>
            <h1 className="mt-2 text-2xl font-extrabold tracking-[-0.035em] text-[#0F1B33] sm:text-4xl lg:text-[44px] xl:text-[48px] sm:leading-[1.1] lg:leading-[1.08]">See BrickOps through the workflows that matter to your plant.</h1>
            <p className="mt-2 text-xs leading-5 text-slate-600 sm:text-base sm:leading-7 lg:text-lg">Tell us how many plants you manage and what you want to understand. You do not need to send operational records just to request a walkthrough.</p>

            <div className="mt-4 sm:mt-6 grid gap-2.5 sm:gap-3">
              {demoAreas.map(({ title, text, icon: Icon, tone }) => (
                <div key={title} className="flex items-start gap-3 sm:gap-4 rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3 sm:p-4 shadow-[0_4px_16px_rgba(15,27,51,0.03)]">
                  <span className={`flex h-8 w-8 sm:h-10 sm:w-10 flex-none items-center justify-center rounded-lg sm:rounded-xl ${tone}`}>
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </span>
                  <div>
                    <h2 className="text-xs sm:text-base font-bold text-[#0F1B33]">{title}</h2>
                    <p className="mt-0.5 text-[11px] sm:text-sm leading-4.5 sm:leading-6 text-slate-600">{text}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3.5 sm:mt-5 rounded-xl sm:rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 sm:p-4">
              <div className="flex items-start gap-2.5 sm:gap-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 sm:h-5 sm:w-5 flex-none text-emerald-700" />
                <div>
                  <p className="text-xs sm:text-sm font-bold text-[#0F1B33]">Keep sensitive factory data out of the enquiry.</p>
                  <p className="mt-0.5 text-[11px] sm:text-sm leading-4.5 sm:leading-6 text-slate-600">GSTIN, customer lists, detailed financial data and production records are not required to request a demo.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="w-full">
            <DeferredDemoLeadForm
              subtitle="Request your walkthrough"
              title="Give us only the context needed to make the demo useful."
            />
          </div>
        </section>
      </main>
    </PublicSiteShell>
  );
}
