import { render, screen } from "@testing-library/react";
import ProductionDashboardPage from "./page";
import * as hooks from "@/modules/production/hooks";

vi.mock("@/modules/auth/hooks", () => ({
  usePlants: () => ({ data: [{ id: "p1", name: "Plant 1" }] })
}));

vi.mock("@/modules/production/hooks", () => ({
  useProductionOfflineSync: vi.fn(),
  useProductionDashboardSummary: vi.fn()
}));

const mockedHooks = vi.mocked(hooks);

describe("ProductionDashboardPage", () => {
  it("renders KPI cards from server summary", () => {
    mockedHooks.useProductionDashboardSummary.mockReturnValue({
      data: {
        filters: { plantId: null, fromDate: new Date().toISOString(), toDate: new Date().toISOString(), preset: "TODAY" },
        todayProduction: "120",
        rangeProduction: { totalQuantityProduced: "300", plantWise: [{ plantId: "p1", plantName: "Plant 1", quantityProduced: "300" }] },
        damagedStockSummary: { totalDamaged: "20", plantWise: [{ plantId: "p1", plantName: "Plant 1", damagedQuantity: "20" }] },
        finishedStockSummary: { totalAvailable: "700", totalDamaged: "20", plantWise: [{ plantId: "p1", plantName: "Plant 1", availableQuantity: "700", damagedQuantity: "20" }] },
        labourCostSummary: { totalWageAmount: "5000", totalWorkerCount: 10, totalEntries: 2, plantWise: [{ plantId: "p1", plantName: "Plant 1", wageAmount: "5000", workerCount: 10, entryCount: 2 }] }
      },
      isLoading: false,
      error: null,
      isCachedFallback: false,
      lastProductionDashboardSyncAt: null
    } as any);

    render(<ProductionDashboardPage />);
    expect(screen.getByText(/today production/i)).toBeInTheDocument();
    expect(screen.getByText("120")).toBeInTheDocument();
    expect(screen.getByText(/plant-wise production/i)).toBeInTheDocument();
    expect(screen.getByText(/production history/i)).toBeInTheDocument();
  });

  it("shows offline cached fallback banner", () => {
    mockedHooks.useProductionDashboardSummary.mockReturnValue({
      data: {
        filters: { plantId: null, fromDate: new Date().toISOString(), toDate: new Date().toISOString(), preset: "TODAY" },
        todayProduction: "0",
        rangeProduction: { totalQuantityProduced: "0", plantWise: [] },
        damagedStockSummary: { totalDamaged: "0", plantWise: [] },
        finishedStockSummary: { totalAvailable: "0", totalDamaged: "0", plantWise: [] },
        labourCostSummary: { totalWageAmount: "0", totalWorkerCount: 0, totalEntries: 0, plantWise: [] }
      },
      isLoading: false,
      error: new Error("offline"),
      isCachedFallback: true,
      lastProductionDashboardSyncAt: new Date().toISOString()
    } as any);

    render(<ProductionDashboardPage />);
    expect(screen.getByText(/showing cached production dashboard summary/i)).toBeInTheDocument();
  });
});
