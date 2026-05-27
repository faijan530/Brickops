import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { ReportsService } from "../service/reports.service";

export class ReportsController {
  private readonly service = new ReportsService();

  production = async (req: Request, res: Response) => {
    const data = await this.service.production({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      roleName: req.auth!.roleName,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      dateFrom: String(req.query.dateFrom),
      dateTo: String(req.query.dateTo),
      page: typeof req.query.page === "string" ? Number(req.query.page) : undefined,
      pageSize: typeof req.query.pageSize === "string" ? Number(req.query.pageSize) : undefined,
      ipAddress: req.ip
    });
    successResponse(res, "Production report fetched", data);
  };

  inventory = async (req: Request, res: Response) => {
    const data = await this.service.inventory({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      roleName: req.auth!.roleName,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      ipAddress: req.ip
    });
    successResponse(res, "Inventory report fetched", data);
  };

  sales = async (req: Request, res: Response) => {
    const data = await this.service.sales({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      roleName: req.auth!.roleName,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      dateFrom: String(req.query.dateFrom),
      dateTo: String(req.query.dateTo),
      page: typeof req.query.page === "string" ? Number(req.query.page) : undefined,
      pageSize: typeof req.query.pageSize === "string" ? Number(req.query.pageSize) : undefined,
      ipAddress: req.ip
    });
    successResponse(res, "Sales report fetched", data);
  };

  financial = async (req: Request, res: Response) => {
    const data = await this.service.financial({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      roleName: req.auth!.roleName,
      ipAddress: req.ip
    });
    successResponse(res, "Financial report fetched", data);
  };

  expenses = async (req: Request, res: Response) => {
    const data = await this.service.expenses({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      roleName: req.auth!.roleName,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      dateFrom: String(req.query.dateFrom),
      dateTo: String(req.query.dateTo),
      page: typeof req.query.page === "string" ? Number(req.query.page) : undefined,
      pageSize: typeof req.query.pageSize === "string" ? Number(req.query.pageSize) : undefined,
      ipAddress: req.ip
    });
    successResponse(res, "Expense report fetched", data);
  };
}

