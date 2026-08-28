import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PricingHero } from "./PricingHero";

describe("PricingHero component", () => {
  it("renders simplified pricing headline and value props correctly", () => {
    render(<PricingHero />);

    // Eyebrow badge
    expect(screen.getByText(/PLANS & PRICING/i)).toBeInTheDocument();

    // Headline
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Choose the Right Plan for Your Plant/i);

    // Supporting description
    expect(screen.getByText(/Transparent pricing tailored for brick & block manufacturers/i)).toBeInTheDocument();

    // Trust pills
    expect(screen.getByText(/Free trial on all plans/i)).toBeInTheDocument();
    expect(screen.getByText(/No credit card needed/i)).toBeInTheDocument();
    expect(screen.getByText(/Upgrade or cancel anytime/i)).toBeInTheDocument();
  });
});
