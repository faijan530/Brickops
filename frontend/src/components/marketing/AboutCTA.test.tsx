import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AboutCTA } from "./AboutCTA";

beforeEach(() => {
  const mockIntersectionObserver = vi.fn();
  mockIntersectionObserver.mockReturnValue({
    observe: () => null,
    unobserve: () => null,
    disconnect: () => null,
  });
  window.IntersectionObserver = mockIntersectionObserver as unknown as typeof IntersectionObserver;
});

describe("AboutCTA component", () => {
  it("renders brand eyebrow, headline, copy, right header, CTAs and trust line correctly", () => {
    render(<AboutCTA />);

    // Brand Eyebrow
    expect(screen.getByText("BrickOps by JASIQ Labs")).toBeInTheDocument();

    // Left Headline
    const heading = screen.getByRole("heading", { level: 2 });
    expect(heading).toHaveTextContent(/Built for the way/i);
    expect(heading).toHaveTextContent(/brick plants operate/i);

    // Left Description
    expect(
      screen.getByText(/BrickOps by JASIQ Labs develops and supports BrickOps so factory teams can run with confidence and clarity/i)
    ).toBeInTheDocument();

    // Right Header & Description
    const rightHeading = screen.getByRole("heading", { level: 3 });
    expect(rightHeading).toHaveTextContent(/See the product/i);
    expect(
      screen.getByText(/Explore key workflows or start with a focused demo of BrickOps/i)
    ).toBeInTheDocument();

    // Primary CTA (Explore Features -> /features)
    const exploreFeaturesLink = screen.getByRole("link", { name: /Explore Features/i });
    expect(exploreFeaturesLink).toHaveAttribute("href", "/features");

    // Secondary CTA (Book a Free Demo -> /book-demo)
    const bookDemoLink = screen.getByRole("link", { name: /Book a Free Demo/i });
    expect(bookDemoLink).toHaveAttribute("href", "/book-demo");

    // Trust Line
    expect(screen.getByText(/No commitment\. No card required\./i)).toBeInTheDocument();
  });
});
