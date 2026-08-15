import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import VendorAccountPage from "./page";
import * as vendorHooks from "@/modules/vendor/hooks";

const createPaymentMock = vi.fn();
const enqueuePaymentMock = vi.fn();
const setVendorLedgerCacheMock = vi.fn();

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "vendor-1" })
}));

vi.mock("@/modules/vendor/store", () => ({
  useVendorStore: vi.fn((selector: any) =>
    selector({
      enqueuePayment: enqueuePaymentMock,
      ledgerByVendor: {},
      setVendorLedgerCache: setVendorLedgerCacheMock
    })
  )
}));

vi.mock("@/modules/vendor/hooks", () => ({
  useVendorPaymentQueueSync: vi.fn(),
  useVendorDetails: vi.fn(),
  useVendorSummary: vi.fn(),
  useVendorLedger: vi.fn(),
  useUpdateVendor: vi.fn(),
  useCreateVendorPayment: vi.fn(),
  useCreateVendorAdjustment: vi.fn(),
  useReverseVendorPayment: vi.fn()
}));
vi.mock("@/store/auth.store", () => ({
  useAuthStore: vi.fn((selector: any) =>
    selector({
      user: { id: "u-1", fullName: "Cashier One", role: { name: "Cashier" } }
    })
  )
}));

vi.mock("@/modules/auth/hooks", () => ({
  usePlants: vi.fn(() => ({ data: [] }))
}));
vi.mock("@/modules/cashier/hooks", () => ({
  useCashiers: vi.fn(() => ({ data: [] }))
}));

const hooks = vi.mocked(vendorHooks);

describe("Vendor account payment flow", () => {
  beforeEach(() => {
    hooks.useVendorPaymentQueueSync.mockReturnValue(undefined);
    hooks.useVendorDetails.mockReturnValue({
      isLoading: false,
      error: null,
      data: {
        id: "vendor-1",
        name: "Test Vendor",
        mobile: "9999999999",
        gstin: null,
        status: "ACTIVE",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      refetch: vi.fn()
    } as any);
    hooks.useVendorSummary.mockReturnValue({
      isLoading: false,
      data: { totalPurchase: "1500", totalPaid: "1500", currentOutstanding: "0", availableAdvance: "0", lastPaymentDate: "2026-05-10T00:00:00.000Z" }
    } as any);
    hooks.useVendorLedger.mockReturnValue({
      isLoading: false,
      error: null,
      data: {
        rows: [
          {
            id: "l-1",
            vendorId: "vendor-1",
            referenceId: "payment-1",
            referenceType: "PAYMENT",
            entryType: "PAYMENT",
            debit: "0",
            credit: "1500",
            balanceAfter: "-1500",
            paymentMethod: "UPI",
            paymentDate: "2026-05-10T00:00:00.000Z",
            paidByUser: { id: "u-1", fullName: "Cashier One", role: "Cashier" },
            notes: "Via UPI",
            createdAt: "2026-05-10T00:00:00.000Z"
          }
        ],
        total: 1,
        page: 1,
        pageSize: 20
      }
    } as any);
    hooks.useUpdateVendor.mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as any);
    hooks.useCreateVendorAdjustment.mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as any);
    hooks.useCreateVendorPayment.mockReturnValue({ mutateAsync: createPaymentMock, isPending: false } as any);
    hooks.useReverseVendorPayment.mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as any);
    createPaymentMock.mockReset();
    createPaymentMock.mockResolvedValue({});
    enqueuePaymentMock.mockReset();
    setVendorLedgerCacheMock.mockReset();
  });

  it("submits payment with selected payment date", async () => {
    render(<VendorAccountPage />);
    fireEvent.click(screen.getAllByRole("button", { name: "Record Payment" })[0]);
    fireEvent.change(screen.getByPlaceholderText("Enter amount"), { target: { value: "1500" } });
    fireEvent.change(screen.getByDisplayValue(new Date().toISOString().slice(0, 10)), { target: { value: "2026-05-10" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Payment" }));

    await waitFor(() => expect(createPaymentMock).toHaveBeenCalledTimes(1));
    expect(createPaymentMock.mock.calls[0][0]).toMatchObject({
      vendorId: "vendor-1",
      amount: 1500,
      paymentDate: "2026-05-10T00:00:00.000Z"
    });
  });

  it("shows recorded by in payment history", () => {
    render(<VendorAccountPage />);
    expect(screen.getAllByText("Cashier One (Cashier)").length).toBeGreaterThan(0);
  });
});
