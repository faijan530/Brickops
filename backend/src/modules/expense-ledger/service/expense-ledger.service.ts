import { ExpenseLedgerType } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { ExpenseLedgerRepository } from "../repository/expense-ledger.repository";

export class ExpenseLedgerService {
  private readonly repo = new ExpenseLedgerRepository();

  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string) {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access expense ledger for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
  }

  async list(input: {
    tenantId: string;
    userId: string;
    expenseId?: string;
    plantId?: string;
    categoryId?: string;
    ledgerType?: ExpenseLedgerType;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  }) {
    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const plantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    return this.repo.list({ ...input, plantIds });
  }
}
