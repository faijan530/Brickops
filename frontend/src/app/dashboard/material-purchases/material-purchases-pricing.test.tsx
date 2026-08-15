import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import MaterialPurchasesPage from "./page";
import * as inventoryHooks from "@/modules/inventory/hooks";
import * as authHooks from "@/modules/auth/hooks";
import * as masterDataHooks from "@/modules/master-data/hooks";
import * as cashierHooks from "@/modules/cashier/hooks";
import * as vendorHooks from "@/modules/vendor/hooks";

vi.mock("@/modules/cashier/hooks", () => ({
  useCashiers: vi.fn(() => ({ data: [], isLoading: false }))
}));

vi.mock("@/modules/auth/hooks", () => ({
  usePlants: vi.fn()
}));

vi.mock("@/modules/inventory/hooks", () => ({
  useCreatePurchase: vi.fn(),
  usePurchases: vi.fn(),
  useDeletePurchase: vi.fn()
}));

vi.mock("@/modules/master-data/hooks", () => ({
  useCreateVendor: vi.fn(),
  useMaterials: vi.fn(),
  useVendors: vi.fn()
}));

vi.mock("@/modules/vendor/hooks", () => ({
  useVendorSummary: vi.fn(() => ({ data: null, isLoading: false }))
}));

vi.mock("@/modules/inventory/store", () => ({
  useInventoryStore: vi.fn((selector: any) =>
    selector({
      purchaseQueue: [],
      enqueuePurchase: vi.fn()
    })
  )
}));

vi.mock("@/modules/master-data/store", () => ({
  useMasterCacheStore: vi.fn((selector: any) =>
    selector({
      snapshot: {
        vendors: [],
        materials: []
      }
    })
  )
}));

const mockPlants = [{ id: "plant-1", name: "Plant A" }];
const mockVendors = [{ id: "vendor-1", name: "Vendor A" }];
const mockMaterials = [{ id: "material-1", name: "Fly Ash", unit: { code: "TON" } }];

const mockCreatePurchase = vi.fn();
const hooks = vi.mocked(vendorHooks);

describe("Material Purchases Pricing & Layout", () => {
  beforeEach(() => {
    vi.mocked(authHooks.usePlants).mockReturnValue({ data: mockPlants, isLoading: false } as any);
    vi.mocked(masterDataHooks.useVendors).mockReturnValue({ data: mockVendors, isLoading: false } as any);
    vi.mocked(masterDataHooks.useMaterials).mockReturnValue({ data: mockMaterials, isLoading: false } as any);
    vi.mocked(masterDataHooks.useCreateVendor).mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as any);
    hooks.useVendorSummary.mockReturnValue({ data: null, isLoading: false } as any);

    vi.mocked(inventoryHooks.usePurchases).mockReturnValue({ data: [], isLoading: false, error: null } as any);
    vi.mocked(inventoryHooks.useDeletePurchase).mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as any);
    vi.mocked(inventoryHooks.useCreatePurchase).mockReturnValue({
      mutateAsync: mockCreatePurchase,
      isPending: false
    } as any);

    mockCreatePurchase.mockReset();
    mockCreatePurchase.mockResolvedValue({});
  });

  const openModal = async () => {
    render(<MaterialPurchasesPage />);
    const btn = screen.getAllByRole("button", { name: /New Purchase/i })[0];
    fireEvent.click(btn);
    await waitFor(() => expect(screen.getByText("New Material Purchase")).toBeInTheDocument());
  };

  it("renders Plant and Vendor in the first row and Material in the second row", async () => {
    await openModal();
    expect(screen.getByText("Plant")).toBeInTheDocument();
    expect(screen.getByText("Vendor")).toBeInTheDocument();
    expect(screen.getByText("Material")).toBeInTheDocument();
    expect(screen.getByText("Purchase Date")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Enter quantity")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Enter rate")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Enter total value")).toBeInTheDocument();
  });

  it("calculates Total Value when Quantity or Rate changes", async () => {
    await openModal();

    const qtyInput = screen.getByPlaceholderText("Enter quantity") as HTMLInputElement;
    const rateInput = screen.getByPlaceholderText("Enter rate") as HTMLInputElement;
    const totalValInput = screen.getByPlaceholderText("Enter total value") as HTMLInputElement;

    fireEvent.change(qtyInput, { target: { value: "40" } });
    fireEvent.change(rateInput, { target: { value: "400" } });

    expect(totalValInput.value).toBe("16000.00");

    fireEvent.change(qtyInput, { target: { value: "50" } });
    expect(totalValInput.value).toBe("20000.00");
  });

  it("calculates Rate when Total Value is changed", async () => {
    await openModal();

    const qtyInput = screen.getByPlaceholderText("Enter quantity") as HTMLInputElement;
    const rateInput = screen.getByPlaceholderText("Enter rate") as HTMLInputElement;
    const totalValInput = screen.getByPlaceholderText("Enter total value") as HTMLInputElement;

    fireEvent.change(qtyInput, { target: { value: "40" } });
    fireEvent.change(totalValInput, { target: { value: "16500" } });

    expect(rateInput.value).toBe("412.50");
  });

  it("switches pricing source back to Quantity * Rate when Quantity is edited again after Total Value edit", async () => {
    await openModal();

    const qtyInput = screen.getByPlaceholderText("Enter quantity") as HTMLInputElement;
    const rateInput = screen.getByPlaceholderText("Enter rate") as HTMLInputElement;
    const totalValInput = screen.getByPlaceholderText("Enter total value") as HTMLInputElement;

    fireEvent.change(qtyInput, { target: { value: "40" } });
    fireEvent.change(rateInput, { target: { value: "400" } });
    expect(totalValInput.value).toBe("16000.00");

    fireEvent.change(totalValInput, { target: { value: "16500" } });
    expect(rateInput.value).toBe("412.50");

    fireEvent.change(qtyInput, { target: { value: "50" } });
    expect(totalValInput.value).toBe("20625.00");
  });

  it("displays Rate with up to 4 decimal places while preserving full precision internally", async () => {
    await openModal();

    const qtyInput = screen.getByPlaceholderText("Enter quantity") as HTMLInputElement;
    const totalValInput = screen.getByPlaceholderText("Enter total value") as HTMLInputElement;
    const rateInput = screen.getByPlaceholderText("Enter rate") as HTMLInputElement;

    fireEvent.change(qtyInput, { target: { value: "3" } });
    fireEvent.change(totalValInput, { target: { value: "100" } });

    expect(rateInput.value).toBe("33.3333");

    fireEvent.click(screen.getByText("Select Vendor"));
    fireEvent.click(screen.getByText("Vendor A"));
    fireEvent.click(screen.getByText("Select Material"));
    fireEvent.click(screen.getByText("Fly Ash"));

    fireEvent.click(screen.getByRole("button", { name: /Save Purchase/i }));

    await waitFor(() => expect(mockCreatePurchase).toHaveBeenCalledTimes(1));
    expect(mockCreatePurchase.mock.calls[0][0].rate).toBeCloseTo(33.333333333333336, 10);
    expect(mockCreatePurchase.mock.calls[0][0].quantity).toBe(3);
  });

  it("shows vendor advance as opt-in and keeps it unchecked by default", async () => {
    hooks.useVendorSummary.mockReturnValue({ data: { availableAdvance: "5000" }, isLoading: false } as any);

    await openModal();

    fireEvent.click(screen.getByText("Select Vendor"));
    fireEvent.click(screen.getByText("Vendor A"));

    expect(screen.getByText("Advance Available")).toBeInTheDocument();
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(false);
  });

  it("shows advance-settled purchases as fully paid in the table", async () => {
    vi.mocked(inventoryHooks.usePurchases).mockReturnValue({
      data: [
        {
          id: "purchase-1",
          purchaseDate: "2026-08-15T00:00:00.000Z",
          vendor: { id: "vendor-1", name: "Vendor A" },
          material: { id: "material-1", name: "Fly Ash", unit: { code: "TON" } },
          quantity: "5",
          totalAmount: "5200",
          paidAmount: "0",
          advanceApplied: "5200",
          dueAmount: "0",
          paymentStatus: "PAID",
          invoiceNumber: "INV-1",
          paymentMethod: null,
          createdByUser: { id: "u-1", fullName: "Saifu" }
        }
      ],
      isLoading: false,
      error: null
    } as any);
    hooks.useVendorSummary.mockReturnValue({ data: { availableAdvance: "0" }, isLoading: false } as any);

    render(<MaterialPurchasesPage />);

    expect(await screen.findByText("PAID")).toBeInTheDocument();
    expect(screen.getByText("₹5,200.00")).toBeInTheDocument();
    expect(screen.getByText("Advance ₹5,200.00")).toBeInTheDocument();
  });

  it("submits a fully advance-settled purchase without cash payment fields", async () => {
    hooks.useVendorSummary.mockReturnValue({ data: { availableAdvance: "5000" }, isLoading: false } as any);

    await openModal();

    fireEvent.click(screen.getByText("Select Vendor"));
    fireEvent.click(screen.getByText("Vendor A"));
    fireEvent.click(screen.getByText("Select Material"));
    fireEvent.click(screen.getByText("Fly Ash"));

    fireEvent.change(screen.getByPlaceholderText("Enter quantity"), { target: { value: "5" } });
    fireEvent.change(screen.getByPlaceholderText("Enter rate"), { target: { value: "1000" } });

    const advanceToggle = screen.getByRole("checkbox") as HTMLInputElement;
    fireEvent.click(advanceToggle);
    expect(advanceToggle.checked).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: /Save Purchase/i }));

    await waitFor(() => expect(mockCreatePurchase).toHaveBeenCalledTimes(1));
    const payload = mockCreatePurchase.mock.calls[0][0];
    expect(payload.paymentStatus).toBe("PAID");
    expect(payload.paidAmount).toBe(0);
    expect(payload.useAdvance).toBe(true);
    expect(payload.advanceApplyAmount).toBe(5000);
    expect(payload.paymentMethod).toBeUndefined();
    expect(payload.cashierId).toBeUndefined();
  });

  it("blocks Rate calculation when Quantity is zero or empty", async () => {
    await openModal();

    const qtyInput = screen.getByPlaceholderText("Enter quantity") as HTMLInputElement;
    const rateInput = screen.getByPlaceholderText("Enter rate") as HTMLInputElement;
    const totalValInput = screen.getByPlaceholderText("Enter total value") as HTMLInputElement;

    fireEvent.change(qtyInput, { target: { value: "" } });
    fireEvent.change(totalValInput, { target: { value: "5000" } });

    expect(rateInput.value).toBe("");

    fireEvent.change(qtyInput, { target: { value: "0" } });
    fireEvent.change(totalValInput, { target: { value: "5000" } });
    expect(rateInput.value).toBe("");
  });

  it("validates Quantity > 0, Rate and Total Value non-negative", async () => {
    await openModal();

    const qtyInput = screen.getByPlaceholderText("Enter quantity") as HTMLInputElement;
    const rateInput = screen.getByPlaceholderText("Enter rate") as HTMLInputElement;
    const totalValInput = screen.getByPlaceholderText("Enter total value") as HTMLInputElement;

    fireEvent.change(qtyInput, { target: { value: "-1" } });
    fireEvent.change(rateInput, { target: { value: "-10" } });

    fireEvent.click(screen.getByText("Save Purchase"));

    await waitFor(() => {
      expect(screen.getByText(/Quantity must be greater than 0|Rate cannot be negative|Total Value cannot be negative/)).toBeInTheDocument();
    });
  });

  it("keeps Transport Cost separate and does not include it in Rate or Total Value calculations", async () => {
    await openModal();

    const qtyInput = screen.getByPlaceholderText("Enter quantity") as HTMLInputElement;
    const rateInput = screen.getByPlaceholderText("Enter rate") as HTMLInputElement;
    const totalValInput = screen.getByPlaceholderText("Enter total value") as HTMLInputElement;
    const transportInput = screen.getByPlaceholderText("Enter transport cost") as HTMLInputElement;

    fireEvent.change(qtyInput, { target: { value: "40" } });
    fireEvent.change(rateInput, { target: { value: "400" } });
    expect(totalValInput.value).toBe("16000.00");

    fireEvent.change(transportInput, { target: { value: "1500" } });

    expect(totalValInput.value).toBe("16000.00");
    expect(rateInput.value).toBe("400");

    expect(screen.getByText(/Total:/)).toBeInTheDocument();
  });
});
