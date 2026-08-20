import { PremiumLegalPage } from "@/components/marketing/PremiumLegalPage";
import { buildMarketingMetadata, siteConfig } from "@/lib/seo/site";

export const metadata = buildMarketingMetadata({
  title: "BrickOps Shipping & Delivery Policy | JASIQ Labs",
  description: "Digital delivery policy for BrickOps SaaS subscriptions operated by JASIQ Labs Private Limited. No physical goods are shipped.",
  path: "/shipping-policy"
});

const sections = [
  ["No physical goods are shipped", "BrickOps is a digitally delivered software-as-a-service product. No physical goods are shipped as part of a normal BrickOps subscription, so there is no courier, freight or physical-delivery tracking for the software service."],
  ["FREE plan delivery", "Where the FREE plan is active and available for self-service registration, account access is created electronically through the approved registration and onboarding flow. No payment card or physical delivery is required for FREE activation."],
  ["Paid plan activation", "For standard paid plans, service access or the paid entitlement is activated electronically after the required payment-provider and server verification and subscription confirmation. A browser-side payment message by itself is not treated as final activation authority."],
  ["How access is delivered", "Customers access BrickOps through the BrickOps web application using the account credentials and tenant access created during registration and onboarding. Authorized staff can be added according to the selected plan and role or access rules."],
  ["Activation delay", "If a payment is confirmed by the provider but the paid entitlement is not reflected immediately, do not pay again. BrickOps may continue provider reconciliation while the customer checks payment and subscription status. If access is not corrected within a reasonable time, contact support with a non-sensitive payment reference."],
  ["Assisted onboarding and implementation", "Where a customer purchases or is offered assisted onboarding, migration, configuration or implementation services, those services are scheduled electronically with the customer. Any separately contracted deliverables or timelines are governed by the applicable order form, proposal or service agreement."],
  ["No physical shipping charges", "BrickOps does not charge shipping or courier fees for the SaaS subscription itself. Any separately agreed on-site visit, hardware, printed material or third-party service would require a separate explicit commercial arrangement and is not implied by a standard BrickOps subscription."],
  ["Support", `Questions about digital delivery or account activation can be sent to ${siteConfig.supportEmail}, raised through the BrickOps Contact page, or discussed on ${siteConfig.supportPhone}. BrickOps is operated by ${siteConfig.companyName}, registered at ${siteConfig.registeredAddress}.`]
] as const;

export default function ShippingPolicyPage() {
  return (
    <PremiumLegalPage
      eyebrow="Digital delivery"
      title="Shipping & Delivery Policy"
      updated="20 August 2026"
      intro="BrickOps is software delivered electronically. This policy explains how FREE and paid software access, activation and assisted onboarding are delivered without physical shipping."
      sections={sections}
    />
  );
}
