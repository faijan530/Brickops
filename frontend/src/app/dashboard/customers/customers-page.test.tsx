import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import CustomersPage from "./page";
import * as customerHooks from "@/modules/customer/hooks";
import * as masterHooks from "@/modules/master-data/hooks";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  )
}));

vi.mock("@/modules/customer/hooks", () => ({
  useCustomerOutstanding: vi.fn(),
  useDownloadCustomerOutstandingPdf: vi.fn()
}));

vi.mock("@/modules/master-data/hooks", () => ({
  useCreateCustomer: vi.fn()
}));

const customerModule = vi.mocked(customerHooks);
const masterModule = vi.mocked(masterHooks);

const baseResponse = {
  isLoading: false,
  error: null,
  refetch: vi.fn(),
  data: {
    rows: [
      {
        customerId: "customer-1",
        customerName: "Acme Traders",
        customerMobile: "9876543210",
        district: "Rewa",
        state: "MP",
        totalBilling: "5000",
        totalReceived: "2000",
        totalOutstanding: "3000",
        lastSaleDate: "2026-06-20T00:00:00.000Z",
        status: "DUE"
      }
    ],
    total: 7,
    page: 1,
    pageSize: 20,
    summary: {
      totalCustomers: 7,
      totalBilling: "777",
      totalReceived: "333",
      totalOutstanding: "444"
    }
  }
};

describe("CustomersPage", () => {
  beforeEach(() => {
    customerModule.useCustomerOutstanding.mockReturnValue(baseResponse as any);
    (customerModule as any).useDownloadCustomerOutstandingPdf.mockReturnValue({ mutateAsync: vi.fn(), isPending: false });
    masterModule.useCreateCustomer.mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as any);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("passes customer, date, and payment filters to the receivables query", async () => {
    render(<CustomersPage />);

    fireEvent.change(screen.getByPlaceholderText("Search by name / mobile"), { target: { value: "acme" } });
    fireEvent.change(screen.getByLabelText("From Date"), { target: { value: "2026-06-10" } });
    fireEvent.change(screen.getByLabelText("To Date"), { target: { value: "2026-06-20" } });
    fireEvent.change(screen.getByLabelText("Payment Status"), { target: { value: "DUE" } });

    await waitFor(() =>
      expect(customerModule.useCustomerOutstanding).toHaveBeenLastCalledWith({
        search: "acme",
        salesDateFrom: "2026-06-10T00:00:00.000Z",
        salesDateTo: "2026-06-20T23:59:59.999Z",
        paymentStatus: "DUE",
        page: 1,
        pageSize: 20
      })
    );
  });

  it("shows a date range error and keeps the last valid query when from date is after to date", async () => {
    render(<CustomersPage />);

    fireEvent.change(screen.getByLabelText("From Date"), { target: { value: "2026-06-20" } });
    await waitFor(() =>
      expect(customerModule.useCustomerOutstanding).toHaveBeenLastCalledWith({
        search: undefined,
        salesDateFrom: "2026-06-20T00:00:00.000Z",
        salesDateTo: undefined,
        paymentStatus: undefined,
        page: 1,
        pageSize: 20
      })
    );

    fireEvent.change(screen.getByLabelText("To Date"), { target: { value: "2026-06-10" } });

    expect(await screen.findByText("From Date must be on or before To Date.")).toBeInTheDocument();
    expect(customerModule.useCustomerOutstanding).toHaveBeenLastCalledWith({
      search: undefined,
      salesDateFrom: "2026-06-20T00:00:00.000Z",
      salesDateTo: undefined,
      paymentStatus: undefined,
      page: 1,
      pageSize: 20
    });
  });

  it("disables pdf download when no matching customers exist", () => {
    customerModule.useCustomerOutstanding.mockReturnValue({
      ...baseResponse,
      data: {
        ...baseResponse.data,
        rows: [],
        total: 0,
        summary: { totalCustomers: 0, totalBilling: "0", totalReceived: "0", totalOutstanding: "0" }
      }
    } as any);

    render(<CustomersPage />);
    expect(screen.getByRole("button", { name: "Download PDF" })).toBeDisabled();
  });

  it("shows a human-readable export error when pdf download fails", async () => {
    const mutateAsync = vi.fn().mockRejectedValue({ userMessage: "Unable to export customer report right now." });
    (customerModule as any).useDownloadCustomerOutstandingPdf.mockReturnValue({ mutateAsync, isPending: false });

    render(<CustomersPage />);
    fireEvent.click(screen.getByRole("button", { name: "Download PDF" }));

    expect(await screen.findByText("Unable to export customer report right now.")).toBeInTheDocument();
  });
});
