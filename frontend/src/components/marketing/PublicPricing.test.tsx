import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ fetchPublicPlans: vi.fn() }));
vi.mock("@/modules/marketing/public-api", () => ({ fetchPublicPlans: mocks.fetchPublicPlans }));

import { PublicPricing } from "./PublicPricing";

describe("P2A-03 PublicPricing", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders only plan data returned by the safe public-plan contract", async () => {
    mocks.fetchPublicPlans.mockResolvedValue([
      { id: "1", code: "PUBLIC", name: "Business", billingCycle: "MONTHLY", price: 1499, currency: "INR", trialDays: 7, maxPlants: 2, maxUsers: 10, features: { advancedReports: true }, sortOrder: 1 }
    ]);
    render(<PublicPricing />);
    expect(await screen.findByText("Business")).toBeInTheDocument();
    expect(screen.getByText(/Plants:/i)).toHaveTextContent("2");
    expect(screen.getByText(/Advanced reports/i)).toBeInTheDocument();
  });

  it("shows a non-invented pricing fallback when no public plan is available", async () => {
    mocks.fetchPublicPlans.mockResolvedValue([]);
    render(<PublicPricing />);
    expect(await screen.findByText(/Pricing is configured around your plant and operating requirements/i)).toBeInTheDocument();
    expect(screen.queryByText(/₹999/i)).not.toBeInTheDocument();
  });
});
