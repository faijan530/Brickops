import { PublicSiteShell } from "@/components/marketing/PublicSiteShell";
import { buildMarketingMetadata } from "@/lib/seo/site";

export const metadata = buildMarketingMetadata({
  title: "BrickOps Privacy Policy | JASIQ Labs",
  description: "Privacy information for the BrickOps public website and demo enquiry form operated by JASIQ Labs Private Limited.",
  path: "/privacy"
});

const sections = [
  ["Information collected on the public website", "When you submit a demo or contact enquiry, we may collect the name, mobile number and optional factory/business context that you choose to provide. Marketing attribution fields such as UTM source, medium and campaign may also be recorded. The public form does not require GSTIN, customer lists, production data or financial records."],
  ["How enquiry information is used", "Enquiry information is used to respond to the request, understand product fit, arrange a demonstration, discuss onboarding or pricing, and maintain a record of the sales conversation."],
  ["Source and referral information", "The application records the public page from which a lead was submitted. Referrer information is reduced to the referring origin and path before storage; query parameters are not intentionally retained in the referrer field."],
  ["Product account data", "Data created after a customer account is established is part of the BrickOps application service rather than this public enquiry page. Its handling depends on the applicable service agreement, product configuration, access controls and legal obligations."],
  ["Security and access", "We use technical and organizational controls intended to limit unauthorized access to application and enquiry data. No system can be described as absolutely secure, and we do not make an absolute security guarantee."],
  ["Retention and deletion", "Information is retained for legitimate business, support, contractual and legal purposes and should be deleted or anonymized when it is no longer reasonably required, subject to applicable obligations."],
  ["Your choices", "You may choose not to submit the public enquiry form. If you have already contacted us, you may request correction or deletion of enquiry information where applicable by contacting JASIQ Labs through the current BrickOps contact channel."],
  ["Updates", "This notice may be updated as the public website, service or legal requirements change. The version shown on this page should be reviewed as part of each production release involving material privacy changes."]
] as const;

export default function PrivacyPage() {
  return <PublicSiteShell><main><section className="border-b border-slate-200 bg-[#F7F9FC] py-14"><div className="mx-auto w-full max-w-[900px] px-4 sm:px-6"><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Legal & privacy</p><h1 className="mt-3 text-4xl font-bold text-[#0F1B33] sm:text-5xl">Privacy Policy</h1><p className="mt-4 text-sm text-slate-500">Public website privacy notice · Last updated 17 August 2026</p></div></section><article className="mx-auto w-full max-w-[900px] space-y-8 px-4 py-14 sm:px-6">{sections.map(([title, body]) => <section key={title}><h2 className="text-2xl font-bold text-slate-950">{title}</h2><p className="mt-3 text-base leading-8 text-slate-600">{body}</p></section>)}<div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900"><strong>Production release note:</strong> legal/privacy wording must be reviewed against the current customer agreements, hosting setup and applicable law before a public launch. The software implementation does not substitute for legal review.</div></article></main></PublicSiteShell>;
}
