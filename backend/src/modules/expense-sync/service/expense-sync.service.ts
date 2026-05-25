import { AppError } from "../../../core/exceptions/app-error";
import { ExpenseDashboardService } from "../../expense-dashboard/service/expense-dashboard.service";
import { ExpenseService } from "../../expense/service/expense.service";
import { ExpenseSyncRepository } from "../repository/expense-sync.repository";

export class ExpenseSyncService {
  private readonly repo = new ExpenseSyncRepository();
  private readonly dashboardService = new ExpenseDashboardService();
  private readonly expenseService = new ExpenseService();

  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string) {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access expense sync for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
  }

  async snapshot(input: { tenantId: string; userId: string; plantId?: string }) {
    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);

    const [categories, recentExpenses, dashboard] = await Promise.all([
      this.repo.getCategories(input.tenantId),
      this.expenseService.recent({ tenantId: input.tenantId, userId: input.userId, plantId: input.plantId, take: 50 }),
      this.dashboardService.getSummary({ tenantId: input.tenantId, userId: input.userId, plantId: input.plantId })
    ]);

    return {
      categories,
      recentExpenses,
      dashboard,
      generatedAt: new Date().toISOString()
    };
  }
}
