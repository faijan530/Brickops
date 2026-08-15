import { fireEvent, render, screen } from "@testing-library/react";
import VendorsPage from "./page";
import * as vendorHooks from "@/modules/vendor/hooks";

vi.mock("@/modules/vendor/hooks", () => ({
  useVendorPaymentQueueSync: vi.fn(),
  useVendorList: vi.fn(),
  useVendorDashboard: vi.fn(),
  useCreateVendor: vi.fn(),
  useUpdateVendor: vi.fn(),
  useDisableVendor: vi.fn(),
  useVendorSync: vi.fn()
}));

vi.mock("@/modules/vendor/store", () => ({
  useVendorStore: vi.fn((selector: any) =>
    selector({
      vendors: [],
      summaries: [],
      queue: [],
      ledgerByVendor: {},
      setCache: vi.fn(),
      setVendorLedgerCache: vi.fn(),
      enqueuePayment: vi.fn(),
      dequeuePayment: vi.fn()
    })
  )
}));

const hooks = vi.mocked(vendorHooks);

const listData = [
  {
    id: "v-1",
    name: "Washim Traders",
    mobile: "9999999999",
    district: "Rewa",
    status: "ACTIVE",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    accountSummary: { totalPurchase: "2000.00", totalPaid: "2500.00", currentOutstanding: "-500.00", availableAdvance: "500.00" }
  },
  {
    id: "v-2",
    name: "Moin Materials",
    mobile: "9516716589",
    district: "Satna",
    status: "INACTIVE",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    accountSummary: { totalPurchase: "0.00", totalPaid: "0.00", currentOutstanding: "0.00", availableAdvance: "0.00" }
  }
];

describe("Vendors page", () => {
  beforeEach(() => {
    hooks.useVendorPaymentQueueSync.mockReturnValue(undefined);
    hooks.useCreateVendor.mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as any);
    hooks.useUpdateVendor.mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as any);
    hooks.useDisableVendor.mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as any);
    hooks.useVendorSync.mockReturnValue({ mutate: vi.fn() } as any);
    hooks.useVendorDashboard.mockReturnValue({
      isLoading: false,
      data: { totalPurchase: "2000", totalPaid: "2500", totalOutstanding: "-500", availableAdvance: "500", outstandingVendors: 0, latestPayments: [] }
    } as any);
    hooks.useVendorList.mockReturnValue({ isLoading: false, error: null, data: listData, refetch: vi.fn() } as any);
  });

  it("renders vendor table rows and outstanding values", () => {
    render(<VendorsPage />);
    expect(screen.getAllByText("Washim Traders").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Moin Materials").length).toBeGreaterThan(0);
    expect(screen.queryByText("Paid to Vendor")).not.toBeInTheDocument();
    expect(screen.getAllByText("Total Advance").length).toBeGreaterThan(0);

    fireEvent.click(screen.getAllByLabelText("Open actions menu for Washim Traders")[0]);
    expect(screen.getAllByText("Open Account").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Edit").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Disable").length).toBeGreaterThan(0);
  });

  it("updates search and status filters", () => {
    render(<VendorsPage />);
    fireEvent.change(screen.getByPlaceholderText("Search vendor by name, mobile, GSTIN"), { target: { value: "washim" } });
    fireEvent.change(screen.getByDisplayValue("All Status"), { target: { value: "INACTIVE" } });
    expect(screen.getByDisplayValue("washim")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Inactive")).toBeInTheDocument();
  });

  it("shows empty state", () => {
    hooks.useVendorList.mockReturnValue({ isLoading: false, error: null, data: [], refetch: vi.fn() } as any);
    render(<VendorsPage />);
    expect(screen.getAllByText(/No vendors found/).length).toBeGreaterThan(0);
  });

  it("shows retry state on error without cache", () => {
    hooks.useVendorList.mockReturnValue({ isLoading: false, error: new Error("failed"), data: null, refetch: vi.fn() } as any);
    render(<VendorsPage />);
    expect(screen.getByText("Unable to load vendors.")).toBeInTheDocument();
  });

  it("renders mobile vendor card content", () => {
    render(<VendorsPage />);
    expect(screen.getAllByText("Rewa").length).toBeGreaterThan(0);
  });
});
