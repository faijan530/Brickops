import { render, screen } from "@testing-library/react";
import ProductionLedgerPage from "./page";
import * as productionHooks from "@/modules/production/hooks";

vi.mock("@/modules/production/hooks", () => ({
  useProductionLedger: vi.fn()
}));

vi.mock("@/modules/auth/hooks", () => ({
  usePlants: vi.fn(() => ({ data: [{ id: "p1", name: "Plant 1" }] }))
}));

const hooks = vi.mocked(productionHooks);

describe("ProductionLedgerPage", () => {
  it("shows cached offline fallback banner", () => {
    hooks.useProductionLedger.mockReturnValue({
      data: [
        {
          id: "l1",
          plantId: "p1",
          brickSizeId: "b1",
          ledgerType: "PRODUCTION_IN",
          referenceType: "PRODUCTION",
          referenceId: "r1",
          quantity: "120",
          balanceAfter: "120",
          notes: "ok",
          createdAt: new Date().toISOString(),
          plant: { id: "p1", name: "Plant 1" },
          brickSize: { id: "b1", name: "Classic", sizeLabel: "4x8" },
          createdByUser: { id: "u1", fullName: "Owner" }
        }
      ],
      isLoading: false,
      error: new Error("offline"),
      isCachedFallback: true,
      lastProductionLedgerSyncAt: new Date().toISOString()
    } as any);

    render(<ProductionLedgerPage />);
    expect(screen.getByText(/showing cached ledger entries/i)).toBeInTheDocument();
  });

  it("renders movement rows with filter controls", () => {
    hooks.useProductionLedger.mockReturnValue({
      data: [
        {
          id: "l2",
          plantId: "p1",
          brickSizeId: "b1",
          ledgerType: "ADJUSTMENT",
          referenceType: "ADJUSTMENT",
          referenceId: "r2",
          quantity: "10",
          balanceAfter: "110",
          notes: "manual",
          createdAt: new Date().toISOString(),
          plant: { id: "p1", name: "Plant 1" },
          brickSize: { id: "b1", name: "Classic", sizeLabel: "4x8" },
          createdByUser: { id: "u1", fullName: "Supervisor" }
        }
      ],
      isLoading: false,
      error: null,
      isCachedFallback: false,
      lastProductionLedgerSyncAt: null
    } as any);

    render(<ProductionLedgerPage />);
    expect(screen.getByText(/All Movements/i)).toBeInTheDocument();
    expect(screen.getAllByText(/ADJUSTMENT/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Classic/i).length).toBeGreaterThan(0);
  });
});
