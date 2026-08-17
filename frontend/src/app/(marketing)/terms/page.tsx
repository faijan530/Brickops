import { PublicSiteShell } from "@/components/marketing/PublicSiteShell";
import { buildMarketingMetadata } from "@/lib/seo/site";

export const metadata = buildMarketingMetadata({
  title: "BrickOps Website Terms | JASIQ Labs",
  description: "Terms for use of the BrickOps public website operated by JASIQ Labs Private Limited.",
  path: "/terms"
});

const sections = [
  ["Website purpose", "The public BrickOps website provides product information, demonstrations, plan information published by the BrickOps billing system and contact options. It is not the customer’s authenticated operational workspace."],
  ["Product information", "We aim to describe current BrickOps capabilities accurately. Some screenshots may use sanitized or illustrative data. A capability should not be treated as contractually included unless it is part of the customer’s selected plan, order or service agreement."],
  ["Pricing and plans", "When the website displays pricing, it reads only plans marked active and public in BrickOps administration. Taxes, onboarding, special implementation work, custom integrations or enterprise arrangements may be addressed separately where applicable."],
  ["Demo requests", "Submitting a demo request does not create a paid subscription or guarantee acceptance of any commercial proposal. Information submitted should be accurate and should not contain confidential customer, employee or financial information that is unnecessary for arranging a demo."],
  ["Customer service terms", "Use of an authenticated BrickOps customer account and paid services is governed by the applicable subscription, order form, service agreement and policies agreed with JASIQ Labs. Those documents take precedence over these public website terms where they conflict."],
  ["Acceptable use", "Do not use the public website or enquiry endpoints to send unlawful, abusive, automated or malicious traffic, probe security controls, impersonate another person or interfere with the service."],
  ["Intellectual property", "BrickOps software, website content, product interfaces and related branding are owned by or licensed to JASIQ Labs except where third-party rights are identified. Access to the public website does not grant rights to copy or redistribute the software."],
  ["Availability and changes", "Public website content, plan availability and product functionality may change as the product evolves. We do not promise uninterrupted access to the public marketing site."],
  ["Contact", "Questions about these website terms or BrickOps commercial arrangements can be submitted through the current BrickOps contact page."]
] as const;

export default function TermsPage() {
  return <PublicSiteShell><main><section className="border-b border-slate-200 bg-[#F7F9FC] py-14"><div className="mx-auto w-full max-w-[900px] px-4 sm:px-6"><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Website terms</p><h1 className="mt-3 text-4xl font-bold text-[#0F1B33] sm:text-5xl">Terms of Use</h1><p className="mt-4 text-sm text-slate-500">Public website terms · Last updated 17 August 2026</p></div></section><article className="mx-auto w-full max-w-[900px] space-y-8 px-4 py-14 sm:px-6">{sections.map(([title, body]) => <section key={title}><h2 className="text-2xl font-bold text-slate-950">{title}</h2><p className="mt-3 text-base leading-8 text-slate-600">{body}</p></section>)}<div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900"><strong>Production release note:</strong> these website terms are an implementation baseline and should be reviewed by qualified counsel against the final commercial agreements and applicable law before public launch.</div></article></main></PublicSiteShell>;
}
