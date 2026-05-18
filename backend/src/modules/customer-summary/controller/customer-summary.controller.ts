import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { CustomerSummaryService } from "../service/customer-summary.service";

export class CustomerSummaryController {
  private readonly service = new CustomerSummaryService();
  private toNumber = (value: unknown): number | undefined => {
    if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
    if (typeof value === "string") {
      const n = Number(value);
      return Number.isFinite(n) ? n : undefined;
    }
    return undefined;
  };

  getByCustomer = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.getByCustomer(req.auth!.tenantId, String(req.params.customerId));
    successResponse(res, "Customer summary fetched", row);
  };

  listOutstanding = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.listOutstanding(req.auth!.tenantId, this.toNumber(req.query.page), this.toNumber(req.query.pageSize), {
      search: typeof req.query.search === "string" ? req.query.search : undefined,
      state: typeof req.query.state === "string" ? req.query.state : undefined,
      district: typeof req.query.district === "string" ? req.query.district : undefined,
      minOutstanding: this.toNumber(req.query.minOutstanding),
      maxOutstanding: this.toNumber(req.query.maxOutstanding),
      overdueOnly:
        typeof req.query.overdueOnly === "boolean"
          ? req.query.overdueOnly
          : typeof req.query.overdueOnly === "string"
          ? req.query.overdueOnly.toLowerCase() === "true"
          : undefined,
      overdueDays: this.toNumber(req.query.overdueDays),
      dateFrom: typeof req.query.dateFrom === "string" ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === "string" ? req.query.dateTo : undefined
    });
    successResponse(res, "Customer outstanding summary fetched", data);
  };

  getDashboard = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getDashboard(req.auth!.tenantId);
    successResponse(res, "Customer financial dashboard fetched", data);
  };

  reconcile = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.reconcile(req.auth!.tenantId, String(req.params.customerId));
    successResponse(res, "Customer summary reconciliation fetched", data);
  };
}
