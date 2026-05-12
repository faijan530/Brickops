import { fireEvent, render, screen } from "@testing-library/react";
import MaterialAdjustmentsPage from "./page";
import * as inventoryHooks from "@/modules/inventory/hooks";

vi.mock("@/modules/inventory/hooks", () => ({
  useCreateAdjustment: vi.fn(),
  useLedger: vi.fn()
}));

vi.mock("@/modules/inventory/store", () => ({
  useInventoryStore: vi.fn((selector: any) =>
    selector({
      adjustmentQueue: [],
      enqueueAdjustment: vi.fn(),
      cachedLedger: []
    })
  )
}));

vi.mock("@/modules/auth/hooks", () => ({
  usePlants: vi.fn(() => ({ data: [{ id: "p1", name: "Plant A" }] }))
}));

vi.mock("@/modules/master-data/hooks", () => ({
  useMaterials: vi.fn(() => ({ data: [{ id: "m1", name: "Cement" }] }))
}));

vi.mock("@/modules/master-data/store", () => ({
  useMasterCacheStore: vi.fn((selector: any) =>
    selector({
      snapshot: { materials: [{ id: "m1", name: "Cement" }] }
    })
  )
}));

vi.mock("@/store/auth.store", () => ({
  useAuthStore: vi.fn((selector: any) =>
    selector({
      activePlantId: "p1"
    })
  )
}));

const hooks = vi.mocked(inventoryHooks);

describe("MaterialAdjustmentsPage", () => {
  it("renders adjustment traceability fields in history", () => {
    hooks.useCreateAdjustment.mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as any);
    hooks.useLedger.mockReturnValue({
      data: [
        {
          id: "l1",
          plant: { id: "p1", name: "Plant A" },
          material: { id: "m1", name: "Cement", unit: { code: "BAG" } },
          quantity: "-2.000",
          balanceAfter: "8.000",
          notes: "Damage: torn packaging",
          createdByUser: { id: "u1", fullName: "Manager One" },
          referenceId: "adj-1",
          createdAt: "2026-05-10T10:00:00.000Z",
          ledgerType: "ADJUSTMENT"
        }
      ],
      isLoading: false,
      error: null
    } as any);

    render(<MaterialAdjustmentsPage />);
    expect(screen.getAllByText("Manager One").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Damage").length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole("button", { name: "Show Details" })[0]);
    expect(screen.getAllByText("adj-1").length).toBeGreaterThan(0);
    expect(screen.getAllByText("10.000").length).toBeGreaterThan(0);
    expect(screen.getAllByText("8.000").length).toBeGreaterThan(0);
  });

  it("opens adjustment modal", () => {
    hooks.useCreateAdjustment.mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as any);
    hooks.useLedger.mockReturnValue({ data: [], isLoading: false, error: null } as any);
    render(<MaterialAdjustmentsPage />);
    fireEvent.click(screen.getByRole("button", { name: "New Adjustment" }));
    expect(screen.getByText("New Material Adjustment")).toBeInTheDocument();
  });
});
