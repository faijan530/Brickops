import { AppError } from "../../../core/exceptions/app-error";
import { ExpenseDashboardRepository } from "../repository/expense-dashboard.repository";

export class ExpenseDashboardService {
  private readonly repo = new ExpenseDashboardRepository();

  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string) {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access expense dashboard for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
  }

  async getSummary(input: { tenantId: string; userId: string; plantId?: string; dateFrom?: string; dateTo?: string }) {
    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const plantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    return this.repo.getSummary({ ...input, plantIds });
  }
}
