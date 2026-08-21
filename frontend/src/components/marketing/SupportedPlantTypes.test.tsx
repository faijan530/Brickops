import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { PublicHomepage } from "./PublicHomepage";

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

describe("SupportedPlantTypes Section UI & Show More/Less Interaction", () => {
  it("renders header content correctly", () => {
    render(<PublicHomepage />);

    expect(screen.getByText("What do you manufacture?")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /built for all brick types\. flexible for blocks & pavers\./i })
    ).toBeInTheDocument();
  });

  it("shows only 3 product cards initially and renders Show More button", () => {
    render(<PublicHomepage />);

    // Initially 3 product card headings rendered
    expect(screen.getByRole("heading", { name: "Fly Ash Bricks" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Solid Concrete Blocks" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Hollow Blocks" })).toBeInTheDocument();

    // Cards 4, 5, 6 hidden initially
    expect(screen.queryByRole("heading", { name: "Paver & Interlocking Blocks" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "AAC Blocks" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Red Clay Bricks" })).not.toBeInTheDocument();

    // Show more button exists
    expect(screen.getByRole("button", { name: /expand product list/i })).toBeInTheDocument();
    expect(screen.getByText("Show more products")).toBeInTheDocument();
  });

  it("expands to reveal all 6 cards on clicking Show More, and collapses back on clicking Show Less", async () => {
    const user = userEvent.setup();
    render(<PublicHomepage />);

    const showMoreBtn = screen.getByRole("button", { name: /expand product list/i });
    await user.click(showMoreBtn);

    // All 6 cards now visible
    expect(screen.getByRole("heading", { name: "Fly Ash Bricks" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Solid Concrete Blocks" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Hollow Blocks" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Paver & Interlocking Blocks" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "AAC Blocks" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Red Clay Bricks" })).toBeInTheDocument();

    // Button text changes to Show less
    const showLessBtn = screen.getByRole("button", { name: /collapse product list/i });
    expect(showLessBtn).toBeInTheDocument();
    expect(screen.getByText("Show less")).toBeInTheDocument();

    // Click Show less
    await user.click(showLessBtn);

    // Collapses back to 3 cards
    expect(screen.getByRole("heading", { name: "Fly Ash Bricks" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Solid Concrete Blocks" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Hollow Blocks" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Paver & Interlocking Blocks" })).not.toBeInTheDocument();
  });

  it("resets expansion state on filter tab change and hides Show More when filtered count <= 3", async () => {
    const user = userEvent.setup();
    render(<PublicHomepage />);

    // 1. Expand All Products first
    await user.click(screen.getByRole("button", { name: /expand product list/i }));
    expect(screen.getByText("Show less")).toBeInTheDocument();

    // 2. Click "Blocks & Pavers" filter (count: 3)
    const blocksTab = screen.getByRole("button", { name: /blocks & pavers/i });
    await user.click(blocksTab);

    // Exactly 3 matching cards shown
    expect(screen.getByRole("heading", { name: "Solid Concrete Blocks" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Hollow Blocks" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Paver & Interlocking Blocks" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Fly Ash Bricks" })).not.toBeInTheDocument();

    // No Show More / Show Less button because count is 3
    expect(screen.queryByText("Show more products")).not.toBeInTheDocument();
    expect(screen.queryByText("Show less")).not.toBeInTheDocument();

    // 3. Click "AAC & Clay" filter (count: 2)
    const aacTab = screen.getByRole("button", { name: /aac & clay/i });
    await user.click(aacTab);

    expect(screen.getByRole("heading", { name: "AAC Blocks" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Red Clay Bricks" })).toBeInTheDocument();
    expect(screen.queryByText("Show more products")).not.toBeInTheDocument();

    // 4. Click back to "All Products" -> resets to compact view (3 cards + Show More)
    const allTab = screen.getByRole("button", { name: /all products/i });
    await user.click(allTab);

    expect(screen.getByRole("heading", { name: "Fly Ash Bricks" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Solid Concrete Blocks" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Hollow Blocks" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Paver & Interlocking Blocks" })).not.toBeInTheDocument();
    expect(screen.getByText("Show more products")).toBeInTheDocument();
  });
});
