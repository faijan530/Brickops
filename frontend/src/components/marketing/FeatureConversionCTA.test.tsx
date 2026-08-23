import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FeatureConversionCTA } from "./FeatureConversionCTA";
import { publicFeatures, type PublicFeature } from "@/modules/marketing/public-content";
import { ShieldCheck } from "lucide-react";

describe("FeatureConversionCTA Reusable Component", () => {
  beforeEach(() => {
    class MockIntersectionObserver {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    }
    window.IntersectionObserver = MockIntersectionObserver as any;
  });
  it("renders Production Management conversion CTA matching the approved design specifications", () => {
    const prodFeature = publicFeatures.find((f) => f.slug === "production-management")!;
    render(<FeatureConversionCTA feature={prodFeature} />);

    // Eyebrow label
    expect(screen.getByText("SEE IT WITH YOUR PLANT WORKFLOW")).toBeInTheDocument();

    // Main Heading & orange highlighted text
    expect(
      screen.getByRole("heading", {
        name: "Choose a paid plan trial or walk through this workflow in a focused demo.",
        level: 2
      })
    ).toBeInTheDocument();
    expect(screen.getByText("focused demo.")).toHaveClass("text-[#E9500E]");

    // Supporting Description
    expect(
      screen.getByText(
        "Trial availability and duration come from the current plan configuration. You do not need to share customer lists, financial records or detailed production data to request a walkthrough."
      )
    ).toBeInTheDocument();

    // 4 Trust Items
    expect(screen.getByText("Secure & private")).toBeInTheDocument();
    expect(screen.getByText("Your data stays safe.")).toBeInTheDocument();

    expect(screen.getByText("Based on your plan")).toBeInTheDocument();
    expect(screen.getByText("Accurate trial details.")).toBeInTheDocument();

    expect(screen.getByText("No sensitive data")).toBeInTheDocument();
    expect(screen.getByText("No lists or financials needed.")).toBeInTheDocument();

    expect(screen.getByText("Guided by experts")).toBeInTheDocument();
    expect(screen.getByText("See it, ask, decide.")).toBeInTheDocument();

    // CTA Buttons
    const viewPlansBtn = screen.getByRole("link", { name: /View Plans & Trials/i });
    expect(viewPlansBtn).toBeInTheDocument();
    expect(viewPlansBtn).toHaveAttribute("href", "/pricing");

    const bookDemoBtn = screen.getByRole("link", { name: /Book Free Demo/i });
    expect(bookDemoBtn).toBeInTheDocument();
    expect(bookDemoBtn).toHaveAttribute("href", "/book-demo");

    // Privacy Strip
    expect(
      screen.getByText("We respect your privacy. No spam, no pressure — just the information you need.")
    ).toBeInTheDocument();
  });

  it("renders on Inventory Management feature page seamlessly", () => {
    const invFeature = publicFeatures.find((f) => f.slug === "inventory-management")!;
    render(<FeatureConversionCTA feature={invFeature} />);

    expect(screen.getByText("SEE IT WITH YOUR PLANT WORKFLOW")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Choose a paid plan trial or walk through this workflow in a focused demo.",
        level: 2
      })
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /View Plans & Trials/i })).toHaveAttribute("href", "/pricing");
    expect(screen.getByRole("link", { name: /Book Free Demo/i })).toHaveAttribute("href", "/book-demo");
  });

  it("renders on Sales & Billing feature page seamlessly", () => {
    const salesFeature = publicFeatures.find((f) => f.slug === "sales-and-billing")!;
    render(<FeatureConversionCTA feature={salesFeature} />);

    expect(screen.getByText("SEE IT WITH YOUR PLANT WORKFLOW")).toBeInTheDocument();
    expect(screen.getByText("Secure & private")).toBeInTheDocument();
    expect(screen.getByText("Guided by experts")).toBeInTheDocument();
  });

  it("supports custom prop overrides cleanly", () => {
    render(
      <FeatureConversionCTA
        eyebrow="TAILORED PLANT WORKFLOW"
        heading={<>Explore our <span className="text-[#E9500E]">custom enterprise demo.</span></>}
        description="Custom walkthrough description for high volume brick manufacturing plants."
        plansHref="/custom-plans"
        demoHref="/schedule-demo"
        trustItems={[
          {
            icon: ShieldCheck,
            title: "Custom Security",
            subtitle: "Enterprise grade."
          }
        ]}
      />
    );

    expect(screen.getByText("TAILORED PLANT WORKFLOW")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Explore our custom enterprise demo.",
        level: 2
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText("Custom walkthrough description for high volume brick manufacturing plants.")
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /View Plans & Trials/i })).toHaveAttribute(
      "href",
      "/custom-plans"
    );
    expect(screen.getByRole("link", { name: /Book Free Demo/i })).toHaveAttribute(
      "href",
      "/schedule-demo"
    );
    expect(screen.getByText("Custom Security")).toBeInTheDocument();
    expect(screen.getByText("Enterprise grade.")).toBeInTheDocument();
  });

  it("has proper accessibility attributes and semantic hierarchy", () => {
    const { container } = render(<FeatureConversionCTA />);

    const section = container.querySelector("section#feature-conversion-cta");
    expect(section).toBeInTheDocument();
    expect(section).toHaveAttribute("aria-labelledby", "feature-conversion-cta-heading");

    const heading = screen.getByRole("heading", { level: 2 });
    expect(heading).toHaveAttribute("id", "feature-conversion-cta-heading");
  });
});
