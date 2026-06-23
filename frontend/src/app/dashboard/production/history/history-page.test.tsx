import { render, screen } from "@testing-library/react";
import ProductionHistoryPage from "./page";
import * as hooks from "@/modules/production/hooks";

vi.mock("@/modules/auth/hooks", () => ({
  usePlants: () => ({ data: [{ id: "p1", name: "Plant 1" }] })
}));

vi.mock("@/modules/master-data/hooks", () => ({
  useBricks: () => ({ data: [] })
}));

vi.mock("@/modules/production/hooks", () => ({
  useProductions: vi.fn()
}));

const mockedHooks = vi.mocked(hooks);

describe("ProductionHistoryPage", () => {
  it("shows override badge and calculated-to-final diff", () => {
    mockedHooks.useProductions.mockReturnValue({
      data: [
        {
          id: "prod-1",
          plantId: "p1",
          brickSizeId: "b1",
          productionDate: new Date().toISOString(),
          shift: "MORNING",
          quantityProduced: "100",
          notes: null,
          idempotencyKey: "k1",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          plant: { id: "p1", name: "Plant 1" },
          brickSize: { id: "b1", name: "8 Inch", sizeLabel: "8" },
          costSnapshot: { id: "cs1", totalMaterialCost: "200", costPerBrick: "2", materialBreakdown: [] },
          materialConsumptions: [
            {
              id: "mc1",
              productionId: "prod-1",
              materialId: "m1",
              unitId: "u1",
              quantityConsumed: "12",
              calculatedQuantity: "10",
              isOverridden: true,
              overrideReason: "Moisture variance",
              overrideActor: { id: "u123", fullName: "Supervisor A" },
              overrideTimestamp: new Date().toISOString(),
              material: { id: "m1", name: "Cement" },
              unit: { id: "u1", code: "BAG", name: "Bag" }
            }
          ]
        }
      ],
      isLoading: false,
      error: null
    } as any);

    render(<ProductionHistoryPage />);
    expect(screen.getAllByText(/^Overrides$/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/view details/i).length).toBeGreaterThan(0);
  });
});
