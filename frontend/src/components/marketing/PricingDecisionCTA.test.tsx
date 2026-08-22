import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PricingDecisionCTA } from "./PricingDecisionCTA";

beforeEach(() => {
  const mockIntersectionObserver = vi.fn();
  mockIntersectionObserver.mockReturnValue({
    observe: () => null,
    unobserve: () => null,
    disconnect: () => null,
  });
  window.IntersectionObserver = mockIntersectionObserver as unknown as typeof IntersectionObserver;
});

describe("PricingDecisionCTA component", () => {
  it("renders eyebrow, headline, copy, CTAs and bottom benefits correctly", () => {
    render(<PricingDecisionCTA />);

    // Eyebrow badge
    expect(screen.getByText(/NEED HELP DECIDING\?/i)).toBeInTheDocument();

    // Headline
    const heading = screen.getByRole("heading", { level: 2 });
    expect(heading).toHaveTextContent(/Show us how your plant works/i);
    expect(heading).toHaveTextContent(/right workflows/i);

    // Supporting copy
    expect(
      screen.getByText(/Our experts will understand your processes and tailor the demo to what matters most for your factory/i)
    ).toBeInTheDocument();

    // Primary CTA (View Plans & Trials)
    const viewPlansLink = screen.getByRole("link", { name: /View Plans & Trials No card required/i });
    expect(viewPlansLink).toHaveAttribute("href", "#plans");

    // Secondary CTA (Book Demo)
    const bookDemoLink = screen.getByRole("link", { name: /Book Demo Personalized walkthrough/i });
    expect(bookDemoLink).toHaveAttribute("href", "/book-demo");

    // Bottom integrated benefit points
    expect(screen.getByText("Understand your workflows")).toBeInTheDocument();
    expect(screen.getByText("Demo what's relevant")).toBeInTheDocument();
    expect(screen.getByText("Save time & resources")).toBeInTheDocument();
    expect(screen.getByText("Make the right decision")).toBeInTheDocument();
  });
});
