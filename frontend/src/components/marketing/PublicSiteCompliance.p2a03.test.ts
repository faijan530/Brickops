import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PrivacyPage from "@/app/(marketing)/privacy/page";
import RefundPolicyPage from "@/app/(marketing)/refund-policy/page";
import ShippingPolicyPage from "@/app/(marketing)/shipping-policy/page";
import TermsPage from "@/app/(marketing)/terms/page";
import { publicSitemapPaths } from "@/app/sitemap";
import { siteConfig } from "@/lib/seo/site";
import { publicLegalNavigation } from "./PublicSiteShell";

const requiredPolicyRoutes = ["/privacy", "/terms", "/refund-policy", "/shipping-policy"];

describe("P2A-03 payment gateway website readiness", () => {
  it("publishes all required legal policy routes in the footer", () => {
    const hrefs = publicLegalNavigation.map((item) => item.href);

    expect(hrefs).toEqual(expect.arrayContaining([
      "/about",
      "/contact",
      ...requiredPolicyRoutes
    ]));
    expect(publicLegalNavigation.map((item) => item.label)).toEqual(expect.arrayContaining([
      "Contact Us",
      "Privacy Policy",
      "Terms & Conditions",
      "Cancellation & Refund Policy",
      "Shipping & Delivery Policy"
    ]));
  });

  it("includes refund and digital delivery policies in the public sitemap", () => {
    expect(publicSitemapPaths).toEqual(expect.arrayContaining(requiredPolicyRoutes));
  });

  it("exposes a consistent legal merchant identity and contact channel", () => {
    expect(siteConfig.companyName).toBe("JASIQ Labs Private Limited");
    expect(siteConfig.brandName).toBe("BrickOps by JASIQ Labs");
    expect(siteConfig.companyCin).toMatch(/^U[0-9A-Z]+$/);
    expect(siteConfig.supportEmail).toContain("@");
    expect(siteConfig.supportPhone).toMatch(/\d/);
    expect(siteConfig.registeredAddress.length).toBeGreaterThan(20);
  });

  it("renders the privacy policy with the legal operator and subscription data scope", () => {
    render(PrivacyPage());

    expect(screen.getByRole("heading", { name: "Privacy Policy", level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Who operates BrickOps" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Account and subscription information" })).toBeInTheDocument();
    expect(screen.getAllByText(new RegExp(siteConfig.supportEmail, "i")).length).toBeGreaterThan(0);
  });

  it("renders the cancellation policy with period-end access and refund semantics", () => {
    render(RefundPolicyPage());

    expect(screen.getByRole("heading", { name: "Cancellation & Refund Policy", level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/end of the current paid billing period/i)).toBeInTheDocument();
    expect(screen.getByText(/normally non-refundable/i)).toBeInTheDocument();
    expect(screen.getByText(/initiate it within 7 business days/i)).toBeInTheDocument();
  });

  it("renders digital delivery policy and explicitly rejects physical shipping", () => {
    render(ShippingPolicyPage());

    expect(screen.getByRole("heading", { name: "Shipping & Delivery Policy", level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "No physical goods are shipped" })).toBeInTheDocument();
    expect(screen.getByText(/digitally delivered software-as-a-service product/i)).toBeInTheDocument();
  });

  it("renders SaaS terms covering recurring billing and cancellation", () => {
    render(TermsPage());

    expect(screen.getByRole("heading", { name: "Terms & Conditions", level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Billing and recurring authorization" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Cancellation and resume" })).toBeInTheDocument();
    expect(screen.getByText(/JASIQ Labs Private Limited is registered at/i)).toBeInTheDocument();
  });
});
