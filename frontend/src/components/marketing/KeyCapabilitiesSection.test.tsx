import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { KeyCapabilitiesSection } from "./KeyCapabilitiesSection";
import { publicFeatures, type PublicFeature } from "@/modules/marketing/public-content";

describe("KeyCapabilitiesSection Reusable Component", () => {
  it("renders Production Management capabilities with exact titles, descriptions, and 01-07 numbering", () => {
    const prodFeature = publicFeatures.find((f) => f.slug === "production-management")!;
    render(<KeyCapabilitiesSection feature={prodFeature} />);

    // Eyebrow & Headings
    expect(screen.getByText("KEY CAPABILITIES")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /What you can manage in this BrickOps workflow\./i, level: 2 })).toBeInTheDocument();
    expect(screen.getByText(/Everything you need to run your brick plant — connected, accurate and easy to manage\./i)).toBeInTheDocument();

    // Exactly 7 items for production management
    expect(prodFeature.capabilities).toHaveLength(7);

    // Verify all capability titles and descriptions
    for (const cap of prodFeature.capabilities) {
      expect(screen.getByText(cap.title)).toBeInTheDocument();
      expect(screen.getByText(cap.description)).toBeInTheDocument();
    }

    // Auto-numbering 01 through 07
    for (let i = 1; i <= 7; i++) {
      const formattedIndex = String(i).padStart(2, "0");
      expect(screen.getByText(formattedIndex)).toBeInTheDocument();
    }

    // Bottom note
    expect(screen.getByText(/Explore each capability in detail and see how/i)).toBeInTheDocument();
  });

  it("renders Inventory Management without hardcoded production content", () => {
    const invFeature = publicFeatures.find((f) => f.slug === "inventory-management")!;
    render(<KeyCapabilitiesSection feature={invFeature} />);

    // Check inventory capabilities
    expect(screen.getByText("Material purchases")).toBeInTheDocument();
    expect(screen.getByText("Plant-level stock balance")).toBeInTheDocument();
    expect(screen.getByText("Material movement ledger")).toBeInTheDocument();

    // Ensure production-specific content is NOT present
    expect(screen.queryByText("Daily production entry")).not.toBeInTheDocument();
    expect(screen.queryByText("Recipe-based material consumption")).not.toBeInTheDocument();
  });

  it("renders Sales & Billing dynamically", () => {
    const salesFeature = publicFeatures.find((f) => f.slug === "sales-and-billing")!;
    render(<KeyCapabilitiesSection feature={salesFeature} />);

    expect(screen.getByText("Brick-size-wise sales")).toBeInTheDocument();
    expect(screen.getByText("GST and non-GST invoices")).toBeInTheDocument();
    expect(screen.getByText("Customer collections")).toBeInTheDocument();

    expect(screen.queryByText("Daily production entry")).not.toBeInTheDocument();
    expect(screen.queryByText("Material purchases")).not.toBeInTheDocument();
  });

  it("gracefully handles variable capability counts (e.g. 4 items)", () => {
    const customFeature: PublicFeature = {
      slug: "custom-workflow",
      eyebrow: "Custom Workflow",
      title: "Custom Workflow Title",
      description: "Custom Workflow Description",
      problem: "Custom Problem",
      solution: "Custom Solution",
      capabilities: [
        { title: "Custom Cap 1", description: "Desc 1" },
        { title: "Custom Cap 2", description: "Desc 2" },
        { title: "Custom Cap 3", description: "Desc 3" },
        { title: "Custom Cap 4", description: "Desc 4" }
      ],
      workflow: ["Step 1", "Step 2"],
      benefits: ["Benefit 1"],
      image: "/marketing/dashboard_img.png",
      imageAlt: "Custom preview",
      related: []
    };

    render(<KeyCapabilitiesSection feature={customFeature} />);

    expect(screen.getByText("Custom Cap 1")).toBeInTheDocument();
    expect(screen.getByText("Custom Cap 4")).toBeInTheDocument();
    expect(screen.getByText("01")).toBeInTheDocument();
    expect(screen.getByText("04")).toBeInTheDocument();
    expect(screen.queryByText("05")).not.toBeInTheDocument();
  });
});
