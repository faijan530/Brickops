import { PremiumLegalPage } from "@/components/marketing/PremiumLegalPage";
import { buildMarketingMetadata } from "@/lib/seo/site";

// Baseline product copy only; production legal review remains a release responsibility.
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
  return <PremiumLegalPage eyebrow="Website terms" title="Terms of Use" updated="17 August 2026" intro="These terms apply to use of the BrickOps public website, product information and enquiry paths before a customer-specific service agreement applies." sections={sections} />;
}
