import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FeaturesHero } from "./FeaturesHero";

describe("FeaturesHero component", () => {
  it("renders eyebrow, headline, copy, 4 capability cards, CTAs and trust line", () => {
    render(<FeaturesHero />);

    // Eyebrow badge
    expect(screen.getByText("BRICKOPS FEATURES")).toBeInTheDocument();

    // Headline elements
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Everything your brick plant needs/i);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/connected/i);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/in one place/i);

    // Supporting copy
    expect(
      screen.getByText(/Power your entire brick manufacturing operations with integrated workflows/i)
    ).toBeInTheDocument();

    // 4 Capability cards
    expect(screen.getByText("Factory-specific")).toBeInTheDocument();
    expect(screen.getByText("Designed for real brick plants")).toBeInTheDocument();

    expect(screen.getByText("Plant-level")).toBeInTheDocument();
    expect(screen.getByText("Every workflow, every role")).toBeInTheDocument();

    expect(screen.getByText("Role-aware")).toBeInTheDocument();
    expect(screen.getByText("Right access for every user")).toBeInTheDocument();

    expect(screen.getByText("Connected history")).toBeInTheDocument();
    expect(screen.getByText("Complete trace, always available")).toBeInTheDocument();

    // CTAs
    expect(screen.getByRole("link", { name: /Explore All Features/i })).toHaveAttribute("href", "#features-grid");
    expect(screen.getByRole("link", { name: /Book a Demo/i })).toHaveAttribute("href", "/book-demo");

    // Trust line
    expect(screen.getByText("Trusted by brick plants across India")).toBeInTheDocument();
  });
});
