import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { FeaturesGrid } from "./FeaturesGrid";

vi.mock("framer-motion", async () => {
  const actual = await vi.importActual<typeof import("framer-motion")>("framer-motion");
  return {
    ...actual,
    AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  };
});

beforeAll(() => {
  const MockIntersectionObserver = vi.fn().mockImplementation(() => ({
    observe: vi.fn(),
    unobserve: vi.fn(),
    disconnect: vi.fn(),
    takeRecords: vi.fn().mockReturnValue([]),
    root: null,
    rootMargin: "",
    thresholds: [],
  }));
  vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
});

describe("FeaturesGrid Component & Expand/Collapse Interaction", () => {
  it("renders section header correctly", () => {
    render(<FeaturesGrid />);

    expect(screen.getByText("ALL FEATURES")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /everything you need to run your brick plant/i })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/integrated modules that cover your entire plant operations/i)
    ).toBeInTheDocument();
  });

  it("shows only 3 feature cards initially with only the Show More control", () => {
    render(<FeaturesGrid />);

    // Initial 3 feature cards
    expect(screen.getByRole("heading", { name: "Production Management" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Inventory Management" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sales & Billing" })).toBeInTheDocument();

    // Hidden cards 4..7
    expect(screen.queryByRole("heading", { name: "Accounts & Collections" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Labour Management" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Expenses & Cashier" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Dashboard & Reports" })).not.toBeInTheDocument();

    // Show More is visible, Show Less is not
    expect(screen.getByRole("button", { name: /show more features/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /show less features/i })).not.toBeInTheDocument();
  });

  it("reveals 3 additional cards on first Show More click and shows BOTH controls", async () => {
    const user = userEvent.setup();
    render(<FeaturesGrid />);

    const showMoreBtn = screen.getByRole("button", { name: /show more features/i });
    await user.click(showMoreBtn);

    // First 6 cards visible
    expect(screen.getByRole("heading", { name: "Production Management" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Inventory Management" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sales & Billing" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Accounts & Collections" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Labour Management" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Expenses & Cashier" })).toBeInTheDocument();

    // Card 7 still hidden
    expect(screen.queryByRole("heading", { name: "Dashboard & Reports" })).not.toBeInTheDocument();

    // Both Show More and Show Less must be visible
    expect(screen.getByRole("button", { name: /show more features/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /show less features/i })).toBeInTheDocument();
  });

  it("reveals remaining cards on second Show More click and shows ONLY Show Less", async () => {
    const user = userEvent.setup();
    render(<FeaturesGrid />);

    // Click 1 -> 6 cards
    await user.click(screen.getByRole("button", { name: /show more features/i }));
    // Click 2 -> 7 cards (all features)
    await user.click(screen.getByRole("button", { name: /show more features/i }));

    // All 7 cards visible
    expect(screen.getByRole("heading", { name: "Production Management" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Inventory Management" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sales & Billing" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Accounts & Collections" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Labour Management" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Expenses & Cashier" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Dashboard & Reports" })).toBeInTheDocument();

    // Fully expanded: Show More hidden, Show Less visible
    expect(screen.queryByRole("button", { name: /show more features/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /show less features/i })).toBeInTheDocument();
  });

  it("collapses in 3-card increments on Show Less clicks back to initial 3 cards", async () => {
    const user = userEvent.setup();
    render(<FeaturesGrid />);

    // Expand to all 7
    await user.click(screen.getByRole("button", { name: /show more features/i }));
    await user.click(screen.getByRole("button", { name: /show more features/i }));
    expect(screen.getByRole("heading", { name: "Dashboard & Reports" })).toBeInTheDocument();

    // Click Show Less -> drops from 7 to 6
    await user.click(screen.getByRole("button", { name: /show less features/i }));
    expect(screen.queryByRole("heading", { name: "Dashboard & Reports" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Expenses & Cashier" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /show more features/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /show less features/i })).toBeInTheDocument();

    // Click Show Less again -> drops from 6 to 3
    await user.click(screen.getByRole("button", { name: /show less features/i }));
    expect(screen.getByRole("heading", { name: "Production Management" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Inventory Management" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sales & Billing" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Accounts & Collections" })).not.toBeInTheDocument();

    // Collapsed back to initial state
    expect(screen.getByRole("button", { name: /show more features/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /show less features/i })).not.toBeInTheDocument();
  });

  it("renders explore links pointing to the correct feature routes", () => {
    render(<FeaturesGrid />);

    const prodLink = screen.getByRole("link", { name: /production management/i });
    expect(prodLink).toHaveAttribute("href", "/features/production-management");

    const invLink = screen.getByRole("link", { name: /inventory management/i });
    expect(invLink).toHaveAttribute("href", "/features/inventory-management");

    const salesLink = screen.getByRole("link", { name: /sales & billing/i });
    expect(salesLink).toHaveAttribute("href", "/features/sales-and-billing");
  });
});
