import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { CustomerService } from "../service/customer.service";
import { applicationLogger } from "../../../core/logger/application.logger";

export class CustomerController {
  private readonly service = new CustomerService();
  private toNumber = (value: unknown): number | undefined => {
    if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
    if (typeof value === "string") {
      const n = Number(value);
      return Number.isFinite(n) ? n : undefined;
    }
    return undefined;
  };

  create = async (req: Request, res: Response): Promise<void> => { const row = await this.service.create({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, ...req.body, ipAddress: req.ip }); successResponse(res, "Customer created successfully", row, StatusCodes.CREATED); };
  getById = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.getById(req.auth!.tenantId, String(req.params.id));
    successResponse(res, "Customer fetched", row);
  };
  list = async (req: Request, res: Response): Promise<void> => {
    const startedAt = Date.now();
    const rows = await this.service.list(
      req.auth!.tenantId,
      { search: typeof req.query.search === "string" ? req.query.search : undefined, status: typeof req.query.status === "string" ? (req.query.status as "ACTIVE" | "INACTIVE" | "ALL") : "ALL" },
      this.toNumber(req.query.page),
      this.toNumber(req.query.pageSize)
    );
    const elapsedMs = Date.now() - startedAt;
    res.setHeader("x-customer-lookup-ms", String(elapsedMs));
    if ((typeof req.query.search === "string" && req.query.search.trim().length > 0) && elapsedMs > 200) {
      applicationLogger.businessEvent({
        action: "CUSTOMER_LOOKUP_SLOW",
        entityType: "customer_lookup",
        module: "customer",
        severity: "warn",
        reason: `lookup exceeded target: ${elapsedMs}ms`
      });
    }
    successResponse(res, "Customers fetched", rows);
  };
  update = async (req: Request, res: Response): Promise<void> => { await this.service.update({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, id: String(req.params.id), updates: req.body, ipAddress: req.ip }); successResponse(res, "Customer updated successfully", {}); };
  remove = async (req: Request, res: Response): Promise<void> => { await this.service.remove({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, id: String(req.params.id), ipAddress: req.ip }); successResponse(res, "Customer deleted successfully", {}); };
}
