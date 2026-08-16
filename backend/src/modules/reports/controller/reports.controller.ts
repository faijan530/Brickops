import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { ReportsService } from "../service/reports.service";

export class ReportsController {
  private readonly service = new ReportsService();

  private common(req: Request) {
    return {
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      roleName: req.auth!.roleName,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      page: typeof req.query.page === "string" ? Number(req.query.page) : undefined,
      pageSize: typeof req.query.pageSize === "string" ? Number(req.query.pageSize) : undefined,
      ipAddress: req.ip
    };
  }

  private flow(req: Request) {
    return {
      ...this.common(req),
      dateFrom: String(req.query.dateFrom),
      dateTo: String(req.query.dateTo)
    };
  }

  production = async (req: Request, res: Response) => {
    const data = await this.service.production(this.flow(req));
    successResponse(res, "Production report fetched", data);
  };

  inventory = async (req: Request, res: Response) => {
    const data = await this.service.inventory(this.common(req));
    successResponse(res, "Inventory report fetched", data);
  };

  sales = async (req: Request, res: Response) => {
    const data = await this.service.sales(this.flow(req));
    successResponse(res, "Sales report fetched", data);
  };

  financial = async (req: Request, res: Response) => {
    const data = await this.service.financial(this.common(req));
    successResponse(res, "Financial report fetched", data);
  };

  expenses = async (req: Request, res: Response) => {
    const data = await this.service.expenses(this.flow(req));
    successResponse(res, "Expense report fetched", data);
  };

  customers = async (req: Request, res: Response) => {
    const data = await this.service.customers(this.common(req));
    successResponse(res, "Customer financial report fetched", data);
  };

  vendors = async (req: Request, res: Response) => {
    const data = await this.service.vendors(this.common(req));
    successResponse(res, "Vendor financial report fetched", data);
  };

  labour = async (req: Request, res: Response) => {
    const data = await this.service.labour(this.flow(req));
    successResponse(res, "Labour report fetched", data);
  };

  cashiers = async (req: Request, res: Response) => {
    const data = await this.service.cashiers(this.flow(req));
    successResponse(res, "Cashier report fetched", data);
  };

  purchases = async (req: Request, res: Response) => {
    const data = await this.service.purchases(this.flow(req));
    successResponse(res, "Purchase report fetched", data);
  };

  collections = async (req: Request, res: Response) => {
    const data = await this.service.collections(this.flow(req));
    successResponse(res, "Customer collections report fetched", data);
  };

  vendorPayments = async (req: Request, res: Response) => {
    const data = await this.service.vendorPayments(this.flow(req));
    successResponse(res, "Vendor payments report fetched", data);
  };
}
