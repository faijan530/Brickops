import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ fetchPublicPlans: vi.fn() }));
vi.mock("@/modules/marketing/public-api", () => ({ fetchPublicPlans: mocks.fetchPublicPlans }));

import { PublicPricing } from "./PublicPricing";

describe("P2A-03 PublicPricing", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders versioned public prices and self-serve CTA", async () => {
    mocks.fetchPublicPlans.mockResolvedValue([
      {
        id: "1",
        code: "PLANT",
        name: "Plant",
        maxPlants: 1,
        maxUsers: null,
        features: { exports: true },
        sortOrder: 10,
        isRecommended: false,
        ctaMode: "CHOOSE_PLAN",
        annualSavingPercent: 17,
        prices: [
          { priceVersionId: "m1", version: 1, billingCycle: "MONTHLY", amount: 2499, currency: "INR", taxBehavior: "EXCLUSIVE" },
          { priceVersionId: "y1", version: 2, billingCycle: "YEARLY", amount: 24990, currency: "INR", taxBehavior: "EXCLUSIVE" }
        ]
      }
    ]);

    render(<PublicPricing />);
    expect(await screen.findByText("Plant")).toBeInTheDocument();
    expect(screen.getByText(/₹24,990/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Choose Plant/i })).toHaveAttribute("href", expect.stringContaining("plan=PLANT"));

    fireEvent.click(screen.getByRole("button", { name: "Monthly" }));
    expect(screen.getByText(/₹2,499/)).toBeInTheDocument();
  });

  it("renders FREE as no-card self-serve", async () => {
    mocks.fetchPublicPlans.mockResolvedValue([
      {
        id: "free",
        code: "FREE",
        name: "Free",
        maxPlants: 1,
        maxUsers: null,
        features: {},
        sortOrder: 0,
        isRecommended: false,
        ctaMode: "START_FREE",
        annualSavingPercent: 0,
        prices: [{ priceVersionId: "f1", version: 1, billingCycle: "MONTHLY", amount: 0, currency: "INR", taxBehavior: "EXCLUSIVE" }]
      }
    ]);

    render(<PublicPricing />);
    expect(await screen.findByText(/Free · no card required/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Start Free/i })).toHaveAttribute("href", "/register?plan=FREE");
  });

  it("shows an honest fallback without inventing paid pricing", async () => {
    mocks.fetchPublicPlans.mockResolvedValue([]);
    render(<PublicPricing />);
    expect(await screen.findByText(/Paid-plan pricing is refreshing/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Start Free/i })).toBeInTheDocument();
    expect(screen.queryByText(/₹999/i)).not.toBeInTheDocument();
  });
});
