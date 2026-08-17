import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PublicPricing } from "./PublicPricing";
import { fetchPublicPlans, type PublicPlan } from "@/modules/marketing/public-api";

vi.mock("@/modules/marketing/public-api", () => ({
  fetchPublicPlans: vi.fn()
}));

const plans: PublicPlan[] = [
  {
    id: "free-plan",
    code: "FREE",
    name: "Free",
    maxPlants: 1,
    maxUsers: 3,
    features: { advancedReports: false },
    sortOrder: 10,
    isRecommended: false,
    ctaMode: "START_FREE",
    annualSavingPercent: 0,
    prices: [{ priceVersionId: "free-price", version: 1, billingCycle: "MONTHLY" as const, amount: 0, currency: "INR", taxBehavior: "EXCLUSIVE" }]
  },
  {
    id: "plant-plan",
    code: "PLANT",
    name: "Plant",
    maxPlants: 1,
    maxUsers: 10,
    features: { advancedReports: true, exports: true },
    sortOrder: 20,
    isRecommended: true,
    ctaMode: "CHOOSE_PLAN",
    annualSavingPercent: 17,
    prices: [
      { priceVersionId: "plant-monthly", version: 1, billingCycle: "MONTHLY" as const, amount: 2500, currency: "INR", taxBehavior: "EXCLUSIVE" },
      { priceVersionId: "plant-yearly", version: 1, billingCycle: "YEARLY" as const, amount: 24900, currency: "INR", taxBehavior: "EXCLUSIVE" }
    ]
  }
];

describe("P2A-03 PublicPricing", () => {
  beforeEach(() => {
    vi.mocked(fetchPublicPlans).mockResolvedValue(plans);
  });

  it("shows FREE as a real no-card plan and defaults paid cards to annual billing", async () => {
    render(<PublicPricing />);

    expect(await screen.findByRole("link", { name: /start free/i })).toHaveAttribute("href", "/register?plan=FREE");
    expect(screen.getByText(/free · no card required/i)).toBeInTheDocument();
    expect(screen.getByText(/₹24,900/)).toBeInTheDocument();

    const choosePlant = screen.getByRole("link", { name: /choose plant/i });
    expect(choosePlant).toHaveAttribute("href", "/checkout?plan=PLANT&cycle=YEARLY");
    expect(screen.getByRole("button", { name: /annual/i })).toHaveAttribute("aria-pressed", "true");
  });

  it("switches the selected paid price and checkout handoff to monthly", async () => {
    const user = userEvent.setup();
    render(<PublicPricing />);
    await screen.findByRole("link", { name: /choose plant/i });

    await user.click(screen.getByRole("button", { name: /^monthly$/i }));

    await waitFor(() => expect(screen.getByText(/₹2,500/)).toBeInTheDocument());
    expect(screen.getByRole("link", { name: /choose plant/i })).toHaveAttribute("href", "/checkout?plan=PLANT&cycle=MONTHLY");
    expect(screen.getByRole("button", { name: /^monthly$/i })).toHaveAttribute("aria-pressed", "true");
  });
});
