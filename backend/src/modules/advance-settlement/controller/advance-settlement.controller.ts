import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { AdvanceSettlementService } from "../service/advance-settlement.service";

export class AdvanceSettlementController {
  private readonly service = new AdvanceSettlementService();

  private toNumber = (value: unknown): number | undefined => {
    if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
    if (typeof value === "string") {
      const n = Number(value);
      return Number.isFinite(n) ? n : undefined;
    }
    return undefined;
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.list(
      req.auth!.tenantId,
      this.toNumber(req.query.page),
      this.toNumber(req.query.pageSize),
      {
        vendorId: typeof req.query.vendorId === "string" ? req.query.vendorId : undefined,
        customerId: typeof req.query.customerId === "string" ? req.query.customerId : undefined,
        status: typeof req.query.status === "string" ? (req.query.status as "ACTIVE" | "REVERSED") : undefined
      }
    );
    successResponse(res, "Advance settlements fetched", data);
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params.id);
    const data = await this.service.getById(req.auth!.tenantId, id);
    successResponse(res, "Advance settlement fetched", data);
  };

  reverse = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params.id);
    const reason = typeof req.body.reason === "string" ? req.body.reason : "";
    const result = await this.service.reverse({
      tenantId: req.auth!.tenantId,
      settlementId: id,
      userId: req.auth!.userId,
      reason
    });
    successResponse(res, "Advance settlement reversed successfully", result);
  };
}
