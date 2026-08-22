import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PricingHero } from "./PricingHero";

describe("PricingHero component", () => {
  it("renders key pricing headline and value props correctly", () => {
    render(<PricingHero />);

    // Eyebrow badge
    expect(screen.getByText("PRICING")).toBeInTheDocument();

    // Headline elements
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Start free/i);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Pay for more capacity/i);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/when you need it/i);

    // Supporting description
    expect(screen.getByText(/BrickOps helps bricks manufacturing plants run every operation/i)).toBeInTheDocument();

    // Compact trust points
    expect(screen.getByText("₹0 Free plan")).toBeInTheDocument();
    expect(screen.getByText("No card required")).toBeInTheDocument();
    expect(screen.getByText("Upgrade anytime")).toBeInTheDocument();

    // CTAs
    expect(screen.getByRole("link", { name: /Explore Plans/i })).toHaveAttribute("href", "#plans");
    expect(screen.getByRole("link", { name: /Watch Demo/i })).toHaveAttribute("href", "https://youtu.be/bc1BbvlWmNY");

    // Supporting trust sentence
    expect(screen.getByText(/Trusted by growing brick plants to simplify operations and drive profits/i)).toBeInTheDocument();

    // Right-side 2x2 grid features
    expect(screen.getByText("Complete Plant Operations")).toBeInTheDocument();
    expect(screen.getByText("Real-time Insights")).toBeInTheDocument();
    expect(screen.getByText("Secure & Reliable")).toBeInTheDocument();
    expect(screen.getByText("Scalable Pricing")).toBeInTheDocument();

    // Slim bottom trust strip
    expect(screen.getByText("Role-based access")).toBeInTheDocument();
    expect(screen.getByText("Tenant-isolated records")).toBeInTheDocument();
    expect(screen.getByText("No per-transaction charge")).toBeInTheDocument();
    expect(screen.getByText("Core data integrity")).toBeInTheDocument();
  });
});
