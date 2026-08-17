import { DemoLeadForm } from "@/components/marketing/DemoLeadForm";
import { PublicSiteShell } from "@/components/marketing/PublicSiteShell";
import { buildMarketingMetadata } from "@/lib/seo/site";

export const metadata = buildMarketingMetadata({
  title: "Book a Free BrickOps Demo | Brick Factory Management Software",
  description: "Request a BrickOps demo for your brick factory. Share only basic contact and factory context so the walkthrough can focus on your operations.",
  path: "/book-demo"
});

export default function BookDemoPage() {
  return <PublicSiteShell><main className="bg-[#F7F9FC]"><section className="mx-auto grid w-full max-w-[1240px] gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[0.85fr_1.15fr] lg:items-start lg:px-8"><div className="lg:sticky lg:top-28"><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Free product walkthrough</p><h1 className="mt-3 text-4xl font-bold tracking-[-0.035em] text-[#0F1B33] sm:text-5xl">See BrickOps using the workflows that matter to your plant</h1><p className="mt-5 text-lg leading-8 text-slate-600">Tell us how many plants you manage and what you want to understand. You do not need to share GSTIN, customer lists, financial data or production records to request a demo.</p><div className="mt-7 space-y-4 text-sm leading-6 text-slate-700"><p><strong>Production:</strong> daily output, recipes, material consumption and damage.</p><p><strong>Accounts:</strong> sales, customer dues, vendor payables, advances and payments.</p><p><strong>Operations:</strong> raw material stock, labour, expenses, dashboards and reports.</p></div></div><DemoLeadForm /></section></main></PublicSiteShell>;
}
