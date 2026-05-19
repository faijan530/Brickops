import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { SalesService } from "../service/sales.service";
import { SalesStatus } from "@prisma/client";

export class SalesController {
  private readonly service = new SalesService();

  create = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.create({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId: req.body.plantId,
      customerId: req.body.customerId,
      salesDate: req.body.salesDate,
      deliveryDate: req.body.deliveryDate,
      notes: req.body.notes,
      idempotencyKey: req.body.idempotencyKey,
      initialStatus: req.body.initialStatus,
      invoiceType: req.body.invoiceType,
      receivedAmount: req.body.receivedAmount,
      items: req.body.items,
      ipAddress: req.ip
    });
    successResponse(res, result.reused ? "Sale already synced" : "Sale created", result.sale, result.reused ? StatusCodes.OK : StatusCodes.CREATED);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const rows = await this.service.list({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      search: typeof req.query.search === "string" ? req.query.search : undefined,
      invoiceNumber: typeof req.query.invoiceNumber === "string" ? req.query.invoiceNumber : undefined,
      salesDateFrom: typeof req.query.salesDateFrom === "string" ? req.query.salesDateFrom : undefined,
      salesDateTo: typeof req.query.salesDateTo === "string" ? req.query.salesDateTo : undefined,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      customerId: typeof req.query.customerId === "string" ? req.query.customerId : undefined,
      salesStatus: typeof req.query.salesStatus === "string" ? (req.query.salesStatus as SalesStatus) : undefined,
      page: typeof req.query.page === "string" ? Number(req.query.page) : undefined,
      pageSize: typeof req.query.pageSize === "string" ? Number(req.query.pageSize) : undefined
    });
    successResponse(res, "Sales fetched", rows);
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.getById(req.auth!.tenantId, req.auth!.userId, String(req.params.id));
    successResponse(res, "Sale fetched", row);
  };

  updateStatus = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.updateStatus({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      saleId: String(req.params.id),
      nextStatus: req.body.salesStatus,
      idempotencyKey: req.body.idempotencyKey,
      expectedStatusVersion: req.body.expectedStatusVersion,
      ipAddress: req.ip
    });
    successResponse(res, "Sale status updated", row);
  };
}
