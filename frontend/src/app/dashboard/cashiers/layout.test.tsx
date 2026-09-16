import { fireEvent, render, screen } from "@testing-library/react";
import CashiersLayout from "./layout";
import * as cashierHooks from "@/modules/cashier/hooks";
import { useAuthStore } from "@/store/auth.store";

vi.mock("next/navigation", () => ({
  usePathname: vi.fn(() => "/dashboard/cashiers/c123")
}));

vi.mock("@/modules/cashier/hooks", () => ({
  useCashiers: vi.fn(),
  useCashierSummary: vi.fn(),
  useAddCashierFunds: vi.fn()
}));

const hooks = vi.mocked(cashierHooks);

describe("CashiersLayout Add Funds Component", () => {
  const mockCashier = {
    id: "c123",
    isActive: true,
    user: { id: "u1", fullName: "Test Cashier" }
  };

  const mockSummary = {
    openingBalance: "20000",
    totalCredit: "0",
    totalDebit: "0",
    currentBalance: "20000",
    totalFundsAdded: "0"
  };

  beforeEach(() => {
    hooks.useCashiers.mockReturnValue({ data: [mockCashier] } as any);
    hooks.useCashierSummary.mockReturnValue({ data: mockSummary } as any);
    hooks.useAddCashierFunds.mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false
    } as any);
  });

  afterEach(() => {
    useAuthStore.getState().clearAuth();
  });

  it("does not render Add Funds panel for unauthorized roles (e.g. Staff)", () => {
    useAuthStore.setState({
      user: {
        id: "u-staff",
        tenantId: "t1",
        fullName: "Staff Member",
        mobile: "9999999999",
        role: { id: "r-staff", name: "Staff" }
      }
    });

    render(
      <CashiersLayout>
        <div data-testid="child-page">Cashier Detail Content</div>
      </CashiersLayout>
    );

    expect(screen.getByTestId("child-page")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Add Funds/i })).not.toBeInTheDocument();
  });

  it("does not render Add Funds panel for Accountant role", () => {
    useAuthStore.setState({
      user: {
        id: "u-acc",
        tenantId: "t1",
        fullName: "Accountant User",
        mobile: "9999999999",
        role: { id: "r-acc", name: "Accountant" }
      }
    });

    render(
      <CashiersLayout>
        <div data-testid="child-page">Cashier Detail Content</div>
      </CashiersLayout>
    );

    expect(screen.queryByRole("button", { name: /Add Funds/i })).not.toBeInTheDocument();
  });

  it("renders Add Funds panel for Owner role and allows opening modal with impact preview", () => {
    useAuthStore.setState({
      user: {
        id: "u-owner",
        tenantId: "t1",
        fullName: "Business Owner",
        mobile: "9999999999",
        role: { id: "r-owner", name: "Owner" }
      }
    });

    render(
      <CashiersLayout>
        <div data-testid="child-page">Cashier Detail Content</div>
      </CashiersLayout>
    );

    const addFundsBtn = screen.getByRole("button", { name: /Add Funds/i });
    expect(addFundsBtn).toBeInTheDocument();

    // Click to open modal
    fireEvent.click(addFundsBtn);

    expect(screen.getByText("Where did this money come from?")).toBeInTheDocument();
    expect(screen.getByText("Provided By")).toBeInTheDocument();
    expect(screen.getByText("Transaction impact")).toBeInTheDocument();
    expect(screen.getByText(/Customer collections \/ revenue:/i)).toBeInTheDocument();
    expect(screen.getByText("No impact")).toBeInTheDocument();

    // Change source to Borrowed Money
    const select = screen.getByRole("combobox");
    fireEvent.change(select, { target: { value: "LOAN_RECEIVED" } });

    expect(screen.getByText("Borrowed From")).toBeInTheDocument();
  });

  it("renders Add Funds panel for Manager role", () => {
    useAuthStore.setState({
      user: {
        id: "u-mgr",
        tenantId: "t1",
        fullName: "Plant Manager",
        mobile: "9999999999",
        role: { id: "r-mgr", name: "Manager" }
      }
    });

    render(
      <CashiersLayout>
        <div data-testid="child-page">Cashier Detail Content</div>
      </CashiersLayout>
    );

    expect(screen.getByRole("button", { name: /Add Funds/i })).toBeInTheDocument();
  });
});
