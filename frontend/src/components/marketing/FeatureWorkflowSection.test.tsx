import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FeatureWorkflowSection } from "./FeatureWorkflowSection";
import { publicFeatures, type PublicFeature } from "@/modules/marketing/public-content";

describe("FeatureWorkflowSection Reusable Component", () => {
  it("renders Production Management workflow matching the approved design specifications", () => {
    const prodFeature = publicFeatures.find((f) => f.slug === "production-management")!;
    render(<FeatureWorkflowSection feature={prodFeature} />);

    // Eyebrow & Headings
    expect(screen.getByText("SIMPLE WORKFLOW")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /How the workflow fits together/i, level: 2 })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "A connected process from production entry to stock update — built for accuracy, visibility and control."
      )
    ).toBeInTheDocument();

    // 5 Production steps
    expect(prodFeature.workflow).toHaveLength(5);

    // Verify all step titles and descriptions
    for (const step of prodFeature.workflow) {
      if (typeof step === "object") {
        expect(screen.getAllByText(step.title).length).toBeGreaterThan(0);
        expect(screen.getAllByText(step.description).length).toBeGreaterThan(0);
      }
    }

    // Numbering 01 to 05
    for (let i = 1; i <= 5; i++) {
      const formattedIndex = String(i).padStart(2, "0");
      expect(screen.getAllByText(formattedIndex).length).toBeGreaterThan(0);
    }

    // Bottom trust note
    expect(
      screen.getByText(
        "Each step is linked, so every change stays accurate across your entire brick plant."
      )
    ).toBeInTheDocument();
  });

  it("renders Inventory Management dynamically without hardcoded production content", () => {
    const invFeature = publicFeatures.find((f) => f.slug === "inventory-management")!;
    render(<FeatureWorkflowSection feature={invFeature} />);

    // Inventory workflow steps
    expect(screen.getAllByText("Configure materials and units").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Record purchase or opening stock").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Production consumes configured materials").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Use controlled adjustments when required").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Review current balance and movement history").length).toBeGreaterThan(0);

    // Bottom note
    expect(
      screen.getByText("Real-time material traceability prevents stock discrepancies across all your brick plants.")
    ).toBeInTheDocument();

    // Ensure production-specific content is NOT present
    expect(screen.queryByText("Choose plant and production date")).not.toBeInTheDocument();
    expect(screen.queryByText("Select brick size and recipe")).not.toBeInTheDocument();
  });

  it("renders Sales & Billing dynamically with appropriate steps and notes", () => {
    const salesFeature = publicFeatures.find((f) => f.slug === "sales-and-billing")!;
    render(<FeatureWorkflowSection feature={salesFeature} />);

    expect(screen.getAllByText("Choose customer and plant").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Add brick quantities and rates").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Create sale and invoice").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Track remaining outstanding in the customer account").length).toBeGreaterThan(0);

    expect(
      screen.getByText("Every sale automatically updates stock deductions and party ledgers in real time.")
    ).toBeInTheDocument();

    expect(screen.queryByText("Configure materials and units")).not.toBeInTheDocument();
    expect(screen.queryByText("Choose plant and production date")).not.toBeInTheDocument();
  });

  it("gracefully supports custom step counts and string arrays", () => {
    const customFeature: PublicFeature = {
      slug: "custom-flow",
      eyebrow: "Custom Flow",
      title: "Custom Flow Title",
      description: "Custom Flow Description",
      problem: "Custom Problem",
      solution: "Custom Solution",
      capabilities: [],
      workflow: [
        { title: "First Custom Step", description: "First Description", icon: "plant" },
        { title: "Second Custom Step", description: "Second Description", icon: "recipe" },
        { title: "Third Custom Step", description: "Third Description", icon: "stock" }
      ],
      workflowDescription: "A custom 3-step workflow.",
      workflowNote: "Custom note for testing.",
      benefits: [],
      image: "/marketing/dashboard_img.png",
      imageAlt: "Custom preview",
      related: []
    };

    render(<FeatureWorkflowSection feature={customFeature} />);

    expect(screen.getAllByText("First Custom Step").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Third Custom Step").length).toBeGreaterThan(0);
    expect(screen.getAllByText("01").length).toBeGreaterThan(0);
    expect(screen.getAllByText("03").length).toBeGreaterThan(0);
    expect(screen.queryByText("04")).not.toBeInTheDocument();
    expect(screen.getByText("Custom note for testing.")).toBeInTheDocument();
  });

  it("supports direct prop overrides", () => {
    render(
      <FeatureWorkflowSection
        title="Custom Header Title."
        eyebrow="SPECIAL PROCESS"
        description="Direct description prop test"
        steps={["Step Alpha", "Step Beta"]}
        note="Direct note prop test"
      />
    );

    expect(screen.getByText("SPECIAL PROCESS")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Custom Header Title/i, level: 2 })).toBeInTheDocument();
    expect(screen.getByText("Direct description prop test")).toBeInTheDocument();
    expect(screen.getAllByText("Step Alpha").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Step Beta").length).toBeGreaterThan(0);
    expect(screen.getByText("Direct note prop test")).toBeInTheDocument();
  });
});
