import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ fetchPublicPlans: vi.fn() }));
vi.mock("@/modules/marketing/public-api", () => ({ fetchPublicPlans: mocks.fetchPublicPlans }));

import { PublicPricing } from "./PublicPricing";

describe("P2A-03 PublicPricing", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders versioned public prices, configured features and paid trial CTA", async () => {
    mocks.fetchPublicPlans.mockResolvedValue([
      {
        id: "1",
        code: "PLANT",
        name: "Plant",
        maxPlants: 1,
        maxUsers: null,
        features: ["Daily production tracking", "Owner stock visibility"],
        sortOrder: 10,
        isRecommended: false,
        trialDays: 14,
        ctaMode: "START_TRIAL",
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
    expect(screen.getByText(/14-day free trial/i)).toBeInTheDocument();
    expect(screen.getByText("Daily production tracking")).toBeInTheDocument();
    expect(screen.getByText("Owner stock visibility")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Start 14-Day Trial/i })).toHaveAttribute("href", expect.stringContaining("plan=PLANT"));

    fireEvent.click(screen.getByRole("button", { name: "Monthly" }));
    expect(screen.getByText(/₹2,499/)).toBeInTheDocument();
  });

  it("renders an enabled free plan when the backend exposes it", async () => {
    mocks.fetchPublicPlans.mockResolvedValue([
      {
        id: "free",
        code: "FREE",
        name: "Free",
        maxPlants: 1,
        maxUsers: null,
        features: ["Historical free feature"],
        sortOrder: 0,
        isRecommended: false,
        trialDays: 0,
        ctaMode: "START_FREE",
        annualSavingPercent: 0,
        prices: [{ priceVersionId: "f1", version: 1, billingCycle: "MONTHLY", amount: 0, currency: "INR", taxBehavior: "EXCLUSIVE" }]
      },
      {
        id: "pro",
        code: "PRO",
        name: "Pro",
        maxPlants: 2,
        maxUsers: 10,
        features: ["Paid feature"],
        sortOrder: 20,
        isRecommended: true,
        trialDays: 7,
        ctaMode: "START_TRIAL",
        annualSavingPercent: 0,
        prices: [{ priceVersionId: "p1", version: 1, billingCycle: "MONTHLY", amount: 3999, currency: "INR", taxBehavior: "EXCLUSIVE" }]
      }
    ]);

    render(<PublicPricing />);
    expect(await screen.findByText("Free")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Start Free/i })).toHaveAttribute("href", expect.stringContaining("plan=FREE"));
    expect(await screen.findByText("Pro")).toBeInTheDocument();
    expect(screen.getByText("Historical free feature")).toBeInTheDocument();
  });

  it("shows payment-required CTA when a paid plan has zero trial days", async () => {
    mocks.fetchPublicPlans.mockResolvedValue([
      {
        id: "paid",
        code: "PLANT",
        name: "Plant",
        maxPlants: 1,
        maxUsers: 5,
        features: [],
        sortOrder: 10,
        isRecommended: false,
        trialDays: 0,
        ctaMode: "CHOOSE_PLAN",
        annualSavingPercent: 0,
        prices: [{ priceVersionId: "m1", version: 1, billingCycle: "MONTHLY", amount: 2499, currency: "INR", taxBehavior: "EXCLUSIVE" }]
      }
    ]);

    render(<PublicPricing />);
    expect(await screen.findByText(/Payment required before operational access/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Choose Plant/i })).toHaveAttribute("href", expect.stringContaining("plan=PLANT"));
  });

  it("does not invent feature bullets when none are configured", async () => {
    mocks.fetchPublicPlans.mockResolvedValue([
      {
        id: "empty-features",
        code: "PLANT",
        name: "Plant",
        maxPlants: 1,
        maxUsers: null,
        features: [],
        sortOrder: 10,
        isRecommended: false,
        trialDays: 14,
        ctaMode: "START_TRIAL",
        annualSavingPercent: 0,
        prices: [{ priceVersionId: "m1", version: 1, billingCycle: "MONTHLY", amount: 2499, currency: "INR", taxBehavior: "EXCLUSIVE" }]
      }
    ]);

    render(<PublicPricing />);
    expect(await screen.findByText("Plant")).toBeInTheDocument();
    expect(screen.queryByText("Complete daily operations")).not.toBeInTheDocument();
    expect(screen.queryByText("Core BrickOps operations")).not.toBeInTheDocument();
    expect(screen.queryByText("Role-based access", { selector: "li span" })).not.toBeInTheDocument();
  });

  it("shows an honest fallback without inventing pricing or trial days", async () => {
    mocks.fetchPublicPlans.mockResolvedValue([]);
    render(<PublicPricing />);
    expect(await screen.findByText(/Live pricing is refreshing/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /View Plans/i })).toBeInTheDocument();
    expect(screen.queryByText(/Start Free/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/₹999/i)).not.toBeInTheDocument();
  });
});
