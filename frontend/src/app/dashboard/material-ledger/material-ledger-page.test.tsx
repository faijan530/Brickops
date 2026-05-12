import { render, screen } from "@testing-library/react";
import MaterialLedgerPage from "./page";
import * as inventoryHooks from "@/modules/inventory/hooks";

vi.mock("@/modules/inventory/hooks", () => ({
  useLedger: vi.fn()
}));

vi.mock("@/modules/master-data/hooks", () => ({
  useMaterials: vi.fn(() => ({ data: [] }))
}));

vi.mock("@/modules/auth/hooks", () => ({
  usePlants: vi.fn(() => ({ data: [] }))
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams()
}));

vi.mock("@/modules/inventory/store", () => ({
  useInventoryStore: vi.fn((selector: any) =>
    selector({
      cachedLedger: [
        {
          id: "l1",
          ledgerType: "PURCHASE_IN",
          quantity: "2.000",
          balanceAfter: "10.000",
          material: { name: "Cement" }
        }
      ]
    })
  )
}));

const hooks = vi.mocked(inventoryHooks);

describe("MaterialLedgerPage", () => {
  it("shows cached ledger fallback when API fails", () => {
    hooks.useLedger.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error("network")
    } as any);

    render(<MaterialLedgerPage />);
    expect(screen.getByText(/showing cached ledger entries/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Cement/i).length).toBeGreaterThan(0);
  });
});
