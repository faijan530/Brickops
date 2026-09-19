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
    const row = await this.service.getByCustomer(req.auth!.tenantId, req.auth!.userId, String(req.params.customerId));
    successResponse(res, "Customer summary fetched", row);
  };

  listOutstanding = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.listOutstanding(req.auth!.tenantId, req.auth!.userId, this.toNumber(req.query.page), this.toNumber(req.query.pageSize), {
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
      salesDateFrom: typeof req.query.salesDateFrom === "string" ? req.query.salesDateFrom : undefined,
      salesDateTo: typeof req.query.salesDateTo === "string" ? req.query.salesDateTo : undefined,
      paymentStatus: typeof req.query.paymentStatus === "string" ? (req.query.paymentStatus as "DUE" | "PAID") : undefined
    });
    successResponse(res, "Customer outstanding summary fetched", data);
  };

  exportPdf = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.exportPdf(req.auth!.tenantId, req.auth!.userId, {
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
      salesDateFrom: typeof req.query.salesDateFrom === "string" ? req.query.salesDateFrom : undefined,
      salesDateTo: typeof req.query.salesDateTo === "string" ? req.query.salesDateTo : undefined,
      paymentStatus: typeof req.query.paymentStatus === "string" ? (req.query.paymentStatus as "DUE" | "PAID") : undefined
    });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${result.fileName}"`);
    res.status(200).send(result.pdf);
  };

  getDashboard = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getDashboard(req.auth!.tenantId, req.auth!.userId);
    successResponse(res, "Customer financial dashboard fetched", data);
  };

  reconcile = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.reconcile(req.auth!.tenantId, req.auth!.userId, String(req.params.customerId));
    successResponse(res, "Customer summary reconciliation fetched", data);
  };
}
