import { AppError } from "../../../core/exceptions/app-error";
import { ExpenseReportRepository } from "../repository/expense-report.repository";

export class ExpenseReportService {
  private readonly repo = new ExpenseReportRepository();

  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string) {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access expense reports for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
  }

  private async scoped<T extends { tenantId: string; userId: string; plantId?: string; categoryId?: string; dateFrom?: string; dateTo?: string }>(
    input: T,
    run: (args: { tenantId: string; plantIds?: string[]; plantId?: string; categoryId?: string; dateFrom?: string; dateTo?: string }) => Promise<unknown>
  ) {
    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const plantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    return run({ tenantId: input.tenantId, plantIds, plantId: input.plantId, categoryId: input.categoryId, dateFrom: input.dateFrom, dateTo: input.dateTo });
  }

  daily(input: { tenantId: string; userId: string; plantId?: string; categoryId?: string; dateFrom?: string; dateTo?: string }) {
    return this.scoped(input, (args) => this.repo.daily(args));
  }

  monthly(input: { tenantId: string; userId: string; plantId?: string; categoryId?: string; dateFrom?: string; dateTo?: string }) {
    return this.scoped(input, (args) => this.repo.monthly(args));
  }

  plantWise(input: { tenantId: string; userId: string; plantId?: string; categoryId?: string; dateFrom?: string; dateTo?: string }) {
    return this.scoped(input, (args) => this.repo.plantWise(args));
  }
}
