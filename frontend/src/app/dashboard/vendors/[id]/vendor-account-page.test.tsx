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
  useVendorPayments: vi.fn(),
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

const now = new Date("2026-08-15T00:00:00.000Z").toISOString();

const baseVendor = {
  id: "vendor-1",
  name: "Test Vendor",
  mobile: "9999999999",
  gstin: null,
  status: "ACTIVE" as const,
  createdAt: now,
  updatedAt: now
};

const setVendorState = ({
  openingBalance,
  summaryOverrides,
  ledgerRows,
  paymentRows
}: {
  openingBalance?: { amount: string; balanceType: "WE_OWE" | "ADVANCE"; asOfDate: string; remarks?: string | null } | null;
  summaryOverrides?: Partial<Record<"totalPurchase" | "totalPaid" | "currentOutstanding" | "availableAdvance" | "lastPaymentDate", string>>;
  ledgerRows?: any[];
  paymentRows?: any[];
}) => {
  hooks.useVendorDetails.mockReturnValue({
    isLoading: false,
    error: null,
    data: {
      ...baseVendor,
      openingBalance: openingBalance ?? null
    },
    refetch: vi.fn()
  } as any);
  hooks.useVendorSummary.mockReturnValue({
    isLoading: false,
    data: {
      totalPurchase: summaryOverrides?.totalPurchase ?? "0",
      totalPaid: summaryOverrides?.totalPaid ?? "0",
      currentOutstanding: summaryOverrides?.currentOutstanding ?? "0",
      availableAdvance: summaryOverrides?.availableAdvance ?? "0",
      lastPaymentDate: summaryOverrides?.lastPaymentDate ?? null
    }
  } as any);
  hooks.useVendorLedger.mockReturnValue({
    isLoading: false,
    error: null,
    data: {
      rows: ledgerRows ?? [],
      total: (ledgerRows ?? []).length,
      page: 1,
      pageSize: 20
    }
  } as any);
  hooks.useVendorPayments.mockReturnValue({
    isLoading: false,
    error: null,
    data: paymentRows ?? []
  } as any);
};

describe("Vendor account payment flow", () => {
  beforeEach(() => {
    hooks.useVendorPaymentQueueSync.mockReturnValue(undefined);
    setVendorState({
      summaryOverrides: {
        totalPurchase: "1500",
        totalPaid: "1500",
        currentOutstanding: "0",
        availableAdvance: "0",
        lastPaymentDate: "2026-05-10T00:00:00.000Z"
      },
      ledgerRows: [
        {
          id: "l-1",
          vendorId: "vendor-1",
          referenceId: "purchase-1",
          referenceType: "PURCHASE",
          entryType: "PURCHASE",
          debit: "1500",
          credit: "0",
          balanceAfter: "1500",
          purchaseMeta: {
            invoiceNumber: "INV-1",
            purchaseDate: "2026-05-10T00:00:00.000Z",
            materialName: "Fly Ash",
            quantity: "10",
            rate: "150",
            paidAmount: "1500",
            dueAmount: "0",
            advanceApplied: "0",
            paymentStatus: "PAID",
            unitLabel: "TON",
            paymentMethod: "UPI",
            notes: "Via UPI"
          },
          createdAt: "2026-05-10T00:00:00.000Z"
        }
      ],
      paymentRows: [
        {
          id: "payment-1",
          vendorId: "vendor-1",
          amount: "1500",
          purpose: "AUTO",
          paymentMethod: "UPI",
          paymentDate: "2026-05-10T00:00:00.000Z",
          notes: "Via UPI",
          paidByUser: { id: "u-1", fullName: "Cashier One", role: { name: "Cashier" } },
          createdAt: "2026-05-10T00:00:00.000Z"
        }
      ]
    });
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

  it("shows opening due as opening balance and keeps it out of payment history", () => {
    setVendorState({
      openingBalance: {
        amount: "60000",
        balanceType: "WE_OWE",
        asOfDate: "2026-08-15T00:00:00.000Z",
        remarks: "Historical liability"
      },
      summaryOverrides: {
        totalPurchase: "0",
        totalPaid: "0",
        currentOutstanding: "60000",
        availableAdvance: "0"
      },
      ledgerRows: [],
      paymentRows: []
    });

    render(<VendorAccountPage />);

    expect(screen.getByText(/Opening Balance:/)).toHaveTextContent("₹60,000.00 Due");
    expect(screen.getByText(/As of 15 Aug 2026/)).toBeInTheDocument();
    expect(screen.queryByText("Paid to Vendor")).not.toBeInTheDocument();
    expect(screen.getAllByText("No payments recorded yet.").length).toBeGreaterThan(0);
    expect(screen.queryByText("Opening Due")).not.toBeInTheDocument();
    expect(screen.queryByText("Advance Used")).not.toBeInTheDocument();
  });

  it("shows opening advance as opening balance and keeps it out of payment history", () => {
    setVendorState({
      openingBalance: {
        amount: "50000",
        balanceType: "ADVANCE",
        asOfDate: "2026-08-15T00:00:00.000Z",
        remarks: "Pre-paid balance"
      },
      summaryOverrides: {
        totalPurchase: "0",
        totalPaid: "0",
        currentOutstanding: "0",
        availableAdvance: "50000"
      },
      ledgerRows: [],
      paymentRows: []
    });

    render(<VendorAccountPage />);

    expect(screen.getByText(/Opening Balance:/)).toHaveTextContent("₹50,000.00 Advance");
    expect(screen.getByText(/As of 15 Aug 2026/)).toBeInTheDocument();
    expect(screen.queryByText("Paid to Vendor")).not.toBeInTheDocument();
    expect(screen.getAllByText("No payments recorded yet.").length).toBeGreaterThan(0);
    expect(screen.queryByText("Opening Advance")).not.toBeInTheDocument();
    expect(screen.queryByText("Advance Used")).not.toBeInTheDocument();
  });
});
