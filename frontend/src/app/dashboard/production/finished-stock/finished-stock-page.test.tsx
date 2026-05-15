import { render, screen } from "@testing-library/react";
import FinishedStockPage from "./page";
import * as productionHooks from "@/modules/production/hooks";

vi.mock("@/modules/production/hooks", () => ({
  useFinishedStock: vi.fn()
}));

vi.mock("@/modules/auth/hooks", () => ({
  usePlants: vi.fn(() => ({ data: [{ id: "p1", name: "Plant 1" }] }))
}));

const hooks = vi.mocked(productionHooks);

describe("FinishedStockPage", () => {
  it("shows cached offline fallback message", () => {
    hooks.useFinishedStock.mockReturnValue({
      data: [
        {
          id: "s1",
          plantId: "p1",
          brickSizeId: "b1",
          availableQuantity: "120",
          damagedQuantity: "5",
          updatedAt: new Date().toISOString(),
          plant: { id: "p1", name: "Plant 1" },
          brickSize: { id: "b1", name: "Classic", sizeLabel: "4x8" }
        }
      ],
      isLoading: false,
      error: new Error("offline"),
      isCachedFallback: true,
      lastFinishedStockSyncAt: new Date().toISOString()
    } as any);

    render(<FinishedStockPage />);
    expect(screen.getByText(/showing cached finished stock/i)).toBeInTheDocument();
  });

  it("renders stock card content suitable for mobile scanning", () => {
    hooks.useFinishedStock.mockReturnValue({
      data: [
        {
          id: "s2",
          plantId: "p1",
          brickSizeId: "b2",
          availableQuantity: "150",
          damagedQuantity: "12",
          updatedAt: new Date().toISOString(),
          plant: { id: "p1", name: "Plant 1" },
          brickSize: { id: "b2", name: "Premium", sizeLabel: "6x9" }
        }
      ],
      isLoading: false,
      error: null,
      isCachedFallback: false,
      lastFinishedStockSyncAt: null
    } as any);

    render(<FinishedStockPage />);
    expect(screen.getAllByText(/Premium/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Available/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Damaged/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Low stock/i)).toBeInTheDocument();
  });
});
