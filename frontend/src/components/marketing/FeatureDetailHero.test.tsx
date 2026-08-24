import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FeatureDetailHero } from "./FeatureDetailHero";
import { publicFeatures } from "@/modules/marketing/public-content";

describe("FeatureDetailHero Reusable Component", () => {
  it("renders Production Management with dynamic headline, description, actions and capability items", () => {
    const prodFeature = publicFeatures.find((f) => f.slug === "production-management")!;
    render(<FeatureDetailHero feature={prodFeature} />);

    expect(screen.getByText("Production Management")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Know what your plant produced every day", level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/Record brick-size-wise production/i)).toBeInTheDocument();

    // CTAs
    expect(screen.getByRole("link", { name: /View Plans & Trials/i })).toHaveAttribute("href", "/pricing");
    expect(screen.getByRole("link", { name: /Book a Free Demo/i })).toHaveAttribute("href", "/book-demo");

    // Back Link
    expect(screen.getByRole("link", { name: /All features/i })).toHaveAttribute("href", "/features");

    // Trust Points
    expect(screen.getByText("Trusted by brick plants across India")).toBeInTheDocument();
    expect(screen.getByText("Built for real plant operations")).toBeInTheDocument();
    expect(screen.getByText("Secure, role-based access")).toBeInTheDocument();

    // Inside this workflow
    expect(screen.getByText("Inside this workflow")).toBeInTheDocument();
    expect(screen.getByText(/Key capabilities included in Production Management/i)).toBeInTheDocument();

    // Dynamic capabilities (Hero renders the first 6 items in a balanced 3x2 grid)
    for (const cap of prodFeature.capabilities.slice(0, 6)) {
      const title = typeof cap === "string" ? cap : cap.title;
      expect(screen.getByText(title)).toBeInTheDocument();
    }
  });

  it("renders Inventory Management without hardcoded production content", () => {
    const invFeature = publicFeatures.find((f) => f.slug === "inventory-management")!;
    render(<FeatureDetailHero feature={invFeature} />);

    expect(screen.getByText("Inventory Management")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Track raw materials from purchase to consumption", level: 1 })).toBeInTheDocument();
    expect(screen.queryByText("Production Management")).not.toBeInTheDocument();
    expect(screen.getByText(/Key capabilities included in Inventory Management/i)).toBeInTheDocument();

    for (const cap of invFeature.capabilities.slice(0, 6)) {
      const title = typeof cap === "string" ? cap : cap.title;
      expect(screen.getByText(title)).toBeInTheDocument();
    }
  });

  it("renders Sales & Billing with dynamic accent and capabilities", () => {
    const salesFeature = publicFeatures.find((f) => f.slug === "sales-and-billing")!;
    render(<FeatureDetailHero feature={salesFeature} />);

    expect(screen.getByText("Sales & Billing")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Manage brick sales, invoices and collections together", level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/Key capabilities included in Sales & Billing/i)).toBeInTheDocument();

    for (const cap of salesFeature.capabilities.slice(0, 6)) {
      const title = typeof cap === "string" ? cap : cap.title;
      expect(screen.getByText(title)).toBeInTheDocument();
    }
  });
});
