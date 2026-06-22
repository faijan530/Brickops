import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import SalesPage from "./page";
import * as salesHooks from "@/modules/sales/hooks";

const useSalesStoreMock = vi.fn();
const useAuthStoreMock = vi.fn();

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  )
}));

vi.mock("@/modules/sales/hooks", () => ({
  useSalesList: vi.fn(),
  useSalesReplayWorker: vi.fn(),
  useDownloadSalesReportPdf: vi.fn()
}));

vi.mock("@/modules/sales/store", () => ({
  useSalesStore: (selector: any) => useSalesStoreMock(selector)
}));

vi.mock("@/store/auth.store", () => ({
  useAuthStore: (selector: any) => useAuthStoreMock(selector)
}));

const hooks = vi.mocked(salesHooks);

const baseResponse = {
  isLoading: false,
  error: null,
  refetch: vi.fn(),
  data: {
    rows: [
      {
        id: "sale-1",
        invoiceNumber: "INV-2026-000001",
        salesDate: "2026-06-20T00:00:00.000Z",
        totalAmount: "118",
        paidAmount: "59",
        dueAmount: "59",
        customer: { id: "customer-1", name: "Acme Bricks", mobile: "9876543210" },
        items: [{ quantity: 5, brickSize: { name: "Classic" } }]
      }
    ],
    total: 7,
    page: 1,
    pageSize: 20,
    summary: {
      salesRecords: 7,
      totalBilling: "777",
      totalReceived: "333",
      totalDue: "444"
    }
  }
};

describe("SalesPage", () => {
  beforeEach(() => {
    useSalesStoreMock.mockImplementation((selector: any) =>
      selector({
        queue: [],
        invoiceCacheByScopeSale: {},
        ledgerCacheByScopeSale: {},
        cacheUpdatedAtByScopeSale: {},
        enqueue: vi.fn(),
        updateState: vi.fn(),
        dequeue: vi.fn(),
        scopedQueue: vi.fn(),
        setInvoiceCache: vi.fn(),
        setLedgerCache: vi.fn()
      })
    );
    useAuthStoreMock.mockImplementation((selector: any) =>
      selector({
        activePlantId: "plant-1",
        accessToken: "token",
        user: { id: "user-1", tenantId: "tenant-1" }
      })
    );
    hooks.useSalesReplayWorker.mockReturnValue(undefined);
    hooks.useSalesList.mockReturnValue(baseResponse as any);
    (hooks as any).useDownloadSalesReportPdf.mockReturnValue({ mutateAsync: vi.fn(), isPending: false });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("passes customer, invoice, date, and payment filters to the sales query", async () => {
    render(<SalesPage />);

    fireEvent.change(screen.getByPlaceholderText("Search customer/mobile/GSTIN"), { target: { value: "acme" } });
    fireEvent.change(screen.getByPlaceholderText("Search invoice number"), { target: { value: "INV-2026-000111" } });
    fireEvent.change(screen.getByLabelText("From Date"), { target: { value: "2026-06-10" } });
    fireEvent.change(screen.getByLabelText("To Date"), { target: { value: "2026-06-20" } });
    fireEvent.change(screen.getByLabelText("Payment Status"), { target: { value: "DUE" } });

    await waitFor(() =>
      expect(hooks.useSalesList).toHaveBeenLastCalledWith({
        search: "acme",
        invoiceNumber: "INV-2026-000111",
        salesDateFrom: "2026-06-10T00:00:00.000Z",
        salesDateTo: "2026-06-20T23:59:59.999Z",
        paymentStatus: "DUE",
        plantId: "plant-1",
        page: 1,
        pageSize: 20
      })
    );
  });

  it("shows a date range error and keeps the last valid query when from date is after to date", async () => {
    render(<SalesPage />);

    fireEvent.change(screen.getByLabelText("From Date"), { target: { value: "2026-06-20" } });
    await waitFor(() =>
      expect(hooks.useSalesList).toHaveBeenLastCalledWith({
        search: undefined,
        invoiceNumber: undefined,
        salesDateFrom: "2026-06-20T00:00:00.000Z",
        salesDateTo: undefined,
        paymentStatus: undefined,
        plantId: "plant-1",
        page: 1,
        pageSize: 20
      })
    );

    fireEvent.change(screen.getByLabelText("To Date"), { target: { value: "2026-06-10" } });

    expect(await screen.findByText("From Date must be on or before To Date.")).toBeInTheDocument();
    expect(hooks.useSalesList).toHaveBeenLastCalledWith({
      search: undefined,
      invoiceNumber: undefined,
      salesDateFrom: "2026-06-20T00:00:00.000Z",
      salesDateTo: undefined,
      paymentStatus: undefined,
      plantId: "plant-1",
      page: 1,
      pageSize: 20
    });
  });

  it("renders summary cards from the filtered summary instead of current page rows and resets filters", async () => {
    render(<SalesPage />);

    expect(screen.getByText("7")).toBeInTheDocument();
    expect(screen.getByText(/777/)).toBeInTheDocument();
    expect(screen.getByText(/333/)).toBeInTheDocument();
    expect(screen.getByText(/444/)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText("Search customer/mobile/GSTIN"), { target: { value: "acme" } });
    fireEvent.change(screen.getByLabelText("Payment Status"), { target: { value: "PAID" } });
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));

    await waitFor(() =>
      expect(hooks.useSalesList).toHaveBeenLastCalledWith({
        search: undefined,
        invoiceNumber: undefined,
        salesDateFrom: undefined,
        salesDateTo: undefined,
        paymentStatus: undefined,
        plantId: "plant-1",
        page: 1,
        pageSize: 20
      })
    );
  });

  it("disables pdf download when no matching sales exist", () => {
    hooks.useSalesList.mockReturnValue({
      ...baseResponse,
      data: {
        ...baseResponse.data,
        rows: [],
        total: 0,
        summary: { salesRecords: 0, totalBilling: "0", totalReceived: "0", totalDue: "0" }
      }
    } as any);

    render(<SalesPage />);
    expect(screen.getByRole("button", { name: "Download PDF" })).toBeDisabled();
  });

  it("shows a human-readable export error when pdf download fails", async () => {
    const mutateAsync = vi.fn().mockRejectedValue({
      userMessage: "Unable to export sales report right now."
    });
    (hooks as any).useDownloadSalesReportPdf.mockReturnValue({ mutateAsync, isPending: false });

    render(<SalesPage />);
    fireEvent.click(screen.getByRole("button", { name: "Download PDF" }));

    expect(await screen.findByText("Unable to export sales report right now.")).toBeInTheDocument();
  });
});
