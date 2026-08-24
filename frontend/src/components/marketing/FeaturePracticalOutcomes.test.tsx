import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FeaturePracticalOutcomes } from "./FeaturePracticalOutcomes";
import { publicFeatures, type PublicFeature } from "@/modules/marketing/public-content";

describe("FeaturePracticalOutcomes Reusable Component", () => {
  it("renders Production Management practical outcomes matching the approved design specifications", () => {
    const prodFeature = publicFeatures.find((f) => f.slug === "production-management")!;
    render(<FeaturePracticalOutcomes feature={prodFeature} />);

    // Eyebrow & Headings
    expect(screen.getByText("PRACTICAL OUTCOME")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "What this helps the factory team understand more clearly.",
        level: 2
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "BrickOps turns daily production data into clear insights that help your team take better decisions, faster."
      )
    ).toBeInTheDocument();

    // Verify all 4 outcome titles and descriptions
    expect(screen.getByText("Clearer daily output visibility")).toBeInTheDocument();
    expect(
      screen.getByText("See exact production by size, recipe and date in real time.")
    ).toBeInTheDocument();

    expect(screen.getByText("Connected material consumption")).toBeInTheDocument();
    expect(
      screen.getByText("Materials are consumed as per recipe and always stay connected.")
    ).toBeInTheDocument();

    expect(screen.getByText("Finished-stock updates from production")).toBeInTheDocument();
    expect(
      screen.getByText("Finished stock updates automatically as production is recorded.")
    ).toBeInTheDocument();

    expect(screen.getByText("Traceable overrides and production history")).toBeInTheDocument();
    expect(
      screen.getByText("Every override is tracked with reason and full production history.")
    ).toBeInTheDocument();
  });

  it("renders Inventory Management dynamically without hardcoded production content", () => {
    const invFeature = publicFeatures.find((f) => f.slug === "inventory-management")!;
    render(<FeaturePracticalOutcomes feature={invFeature} />);

    expect(screen.getByText("PRACTICAL OUTCOME")).toBeInTheDocument();
    expect(
      screen.getByText(
        "BrickOps connects stock movement with purchases and production so your inventory stays accurate in real time."
      )
    ).toBeInTheDocument();

    // Check inventory outcome items
    expect(screen.getByText("Less stock ambiguity")).toBeInTheDocument();
    expect(
      screen.getByText("Know exact material on hand across all factory locations without physical recount delays.")
    ).toBeInTheDocument();
    expect(screen.getByText("Purchase-to-consumption traceability")).toBeInTheDocument();
    expect(screen.getByText("Plant-wise inventory visibility")).toBeInTheDocument();
    expect(screen.getByText("Earlier low-stock attention")).toBeInTheDocument();

    // Ensure production-specific outcomes are NOT present
    expect(screen.queryByText("Clearer daily output visibility")).not.toBeInTheDocument();
    expect(screen.queryByText("Finished-stock updates from production")).not.toBeInTheDocument();
  });

  it("renders Sales & Billing dynamically with tailored outcomes", () => {
    const salesFeature = publicFeatures.find((f) => f.slug === "sales-and-billing")!;
    render(<FeaturePracticalOutcomes feature={salesFeature} />);

    expect(screen.getByText("Connected stock and sales records")).toBeInTheDocument();
    expect(screen.getByText("Faster customer due follow-up")).toBeInTheDocument();
    expect(screen.getByText("Clear invoice history")).toBeInTheDocument();
    expect(screen.getByText("Consistent payment trail")).toBeInTheDocument();

    expect(screen.queryByText("Clearer daily output visibility")).not.toBeInTheDocument();
    expect(screen.queryByText("Less stock ambiguity")).not.toBeInTheDocument();
  });

  it("gracefully supports custom and variable outcome counts", () => {
    const customFeature: PublicFeature = {
      slug: "custom-feature",
      eyebrow: "Custom Feature",
      title: "Custom Title",
      description: "Custom Description",
      problem: "Custom Problem",
      solution: "Custom Solution",
      capabilities: [],
      workflow: [],
      outcomesHeading: "Custom Outcomes Header",
      outcomesDescription: "Custom outcomes description text.",
      outcomes: [
        { title: "Custom Outcome 1", description: "Desc 1", icon: "output" },
        { title: "Custom Outcome 2", description: "Desc 2", icon: "materials" },
        { title: "Custom Outcome 3", description: "Desc 3", icon: "stock" }
      ],
      benefits: [],
      image: "/marketing/dashboard_img.png",
      imageAlt: "Custom preview",
      related: []
    };

    render(<FeaturePracticalOutcomes feature={customFeature} />);

    expect(screen.getByText("Custom Outcomes Header")).toBeInTheDocument();
    expect(screen.getByText("Custom outcomes description text.")).toBeInTheDocument();
    expect(screen.getByText("Custom Outcome 1")).toBeInTheDocument();
    expect(screen.getByText("Desc 1")).toBeInTheDocument();
    expect(screen.getByText("Custom Outcome 2")).toBeInTheDocument();
    expect(screen.getByText("Custom Outcome 3")).toBeInTheDocument();
  });

  it("supports string arrays in benefits as fallback", () => {
    const fallbackFeature: PublicFeature = {
      slug: "fallback-feature",
      eyebrow: "Fallback Feature",
      title: "Fallback Title",
      description: "Fallback Description",
      problem: "Fallback Problem",
      solution: "Fallback Solution",
      capabilities: [],
      workflow: [],
      benefits: ["Fallback Benefit Alpha", "Fallback Benefit Beta"],
      image: "/marketing/dashboard_img.png",
      imageAlt: "Fallback preview",
      related: []
    };

    render(<FeaturePracticalOutcomes feature={fallbackFeature} />);

    expect(screen.getByText("Fallback Benefit Alpha")).toBeInTheDocument();
    expect(screen.getByText("Fallback Benefit Beta")).toBeInTheDocument();
  });

  it("supports direct prop overrides", () => {
    render(
      <FeaturePracticalOutcomes
        eyebrow="TAILORED OUTCOME"
        heading="Direct Override Header"
        description="Direct override description text."
        outcomes={[
          { title: "Direct Item 1", description: "Direct Desc 1" },
          { title: "Direct Item 2", description: "Direct Desc 2" }
        ]}
      />
    );

    expect(screen.getByText("TAILORED OUTCOME")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Direct Override Header", level: 2 })).toBeInTheDocument();
    expect(screen.getByText("Direct override description text.")).toBeInTheDocument();
    expect(screen.getByText("Direct Item 1")).toBeInTheDocument();
    expect(screen.getByText("Direct Desc 1")).toBeInTheDocument();
    expect(screen.getByText("Direct Item 2")).toBeInTheDocument();
    expect(screen.getByText("Direct Desc 2")).toBeInTheDocument();
  });
});
