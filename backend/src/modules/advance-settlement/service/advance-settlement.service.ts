import { AppError } from "../../../core/exceptions/app-error";
import { AdvanceSettlementRepository } from "../repository/advance-settlement.repository";

export class AdvanceSettlementService {
  private readonly repo = new AdvanceSettlementRepository();

  list(tenantId: string, page?: number, pageSize?: number, filters?: { vendorId?: string; customerId?: string; status?: "ACTIVE" | "REVERSED" }) {
    return this.repo.list(tenantId, page, pageSize, filters);
  }

  async getById(tenantId: string, id: string) {
    const row = await this.repo.findById(tenantId, id);
    if (!row) throw new AppError("Advance settlement not found", 404, "ADVANCE_SETTLEMENT_NOT_FOUND");
    return row;
  }

  async reverse(input: {
    tenantId: string;
    settlementId: string;
    userId: string;
    reason: string;
  }) {
    const reason = input.reason.trim();
    if (!reason) throw new AppError("Reversal reason is required", 400, "REVERSAL_REASON_REQUIRED");

    const settlement = await this.repo.findById(input.tenantId, input.settlementId);
    if (!settlement) {
      throw new AppError("Advance settlement not found", 404, "ADVANCE_SETTLEMENT_NOT_FOUND");
    }

    const plantId = settlement.settlementType === "VENDOR_PURCHASE" ? settlement.purchase?.plantId : settlement.sale?.plantId;
    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    if (userPlants.length > 0 && plantId && !userPlants.some((p) => p.plantId === plantId)) {
      throw new AppError("You are not authorized to reverse advance settlements for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }

    return this.repo.reverseWithFinancials({
      tenantId: input.tenantId,
      settlementId: input.settlementId,
      userId: input.userId,
      reason
    });
  }
}
