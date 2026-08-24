import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RelatedWorkflowsSection } from "./RelatedWorkflowsSection";
import { publicFeatures, type PublicFeature } from "@/modules/marketing/public-content";

describe("RelatedWorkflowsSection Reusable Component", () => {
  it("renders Production Management related workflows matching the approved design specifications", () => {
    const prodFeature = publicFeatures.find((f) => f.slug === "production-management")!;
    render(<RelatedWorkflowsSection feature={prodFeature} />);

    // Eyebrow & Heading
    expect(screen.getByText("RELATED WORKFLOWS")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Continue exploring BrickOps.", level: 2 })
    ).toBeInTheDocument();

    // 3 Related Features: Inventory, Labour, Reports & Dashboard
    expect(screen.getByText("Inventory Management")).toBeInTheDocument();
    expect(
      screen.getByText("Track raw materials from purchase to consumption with real-time stock balance and movement control.")
    ).toBeInTheDocument();

    expect(screen.getByText("Labour Management")).toBeInTheDocument();
    expect(
      screen.getByText("Manage labour attendance, wages and productivity across your plant.")
    ).toBeInTheDocument();

    expect(screen.getByText("Dashboard & Reports")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Review production, stock, sales, dues, expenses, labour, cashier and operational follow-up from role-aware dashboards and reports."
      )
    ).toBeInTheDocument();

    // Verify routing links
    expect(screen.getByRole("link", { name: /Inventory Management/i })).toHaveAttribute(
      "href",
      "/features/inventory-management"
    );
    expect(screen.getByRole("link", { name: /Labour Management/i })).toHaveAttribute(
      "href",
      "/features/labour-management"
    );
    expect(screen.getByRole("link", { name: /Dashboard & Reports/i })).toHaveAttribute(
      "href",
      "/features/reports-dashboard"
    );

    // Verify Explore action buttons
    const exploreButtons = screen.getAllByText(/Explore/i);
    expect(exploreButtons.length).toBeGreaterThanOrEqual(3);
  });

  it("renders Inventory Management related workflows dynamically", () => {
    const invFeature = publicFeatures.find((f) => f.slug === "inventory-management")!;
    render(<RelatedWorkflowsSection feature={invFeature} />);

    // Related to Inventory: Production Management, Accounts & Collections, Dashboard & Reports
    expect(screen.getByText("Production Management")).toBeInTheDocument();
    expect(screen.getByText("Accounts & Collections")).toBeInTheDocument();
    expect(screen.getByText("Dashboard & Reports")).toBeInTheDocument();

    // Inventory Management itself must not be in the list
    expect(screen.queryByRole("link", { name: /Inventory Management/i })).not.toBeInTheDocument();
  });

  it("prevents self-reference if current feature slug is accidentally included in related", () => {
    const customFeature: PublicFeature = {
      slug: "test-feature",
      eyebrow: "Test Feature",
      title: "Test Title",
      description: "Test Description",
      problem: "Problem",
      solution: "Solution",
      capabilities: [],
      workflow: [],
      benefits: [],
      image: "/marketing/dashboard_img.png",
      imageAlt: "Preview",
      related: ["test-feature", "production-management", "inventory-management"]
    };

    render(<RelatedWorkflowsSection feature={customFeature} />);

    expect(screen.getByText("Production Management")).toBeInTheDocument();
    expect(screen.getByText("Inventory Management")).toBeInTheDocument();
    expect(screen.queryByText("Test Feature")).not.toBeInTheDocument();
  });

  it("renders null if there are no related features", () => {
    const emptyFeature: PublicFeature = {
      slug: "empty-feature",
      eyebrow: "Empty Feature",
      title: "Empty Title",
      description: "Empty Description",
      problem: "Problem",
      solution: "Solution",
      capabilities: [],
      workflow: [],
      benefits: [],
      image: "/marketing/dashboard_img.png",
      imageAlt: "Preview",
      related: []
    };

    const { container } = render(<RelatedWorkflowsSection feature={emptyFeature} />);
    expect(container.firstChild).toBeNull();
  });

  it("supports direct prop overrides", () => {
    const invFeature = publicFeatures.find((f) => f.slug === "inventory-management")!;
    const prodFeature = publicFeatures.find((f) => f.slug === "production-management")!;

    render(
      <RelatedWorkflowsSection
        eyebrow="MORE CAPABILITIES"
        heading="Explore other plant modules."
        relatedFeatures={[invFeature, prodFeature]}
      />
    );

    expect(screen.getByText("MORE CAPABILITIES")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Explore other plant modules.", level: 2 })).toBeInTheDocument();
    expect(screen.getByText("Inventory Management")).toBeInTheDocument();
    expect(screen.getByText("Production Management")).toBeInTheDocument();
  });
});
