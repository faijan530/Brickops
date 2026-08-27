import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { SalesService } from "../service/sales.service";
import { SalesStatus } from "@prisma/client";

export class SalesController {
  private readonly service = new SalesService();

  private parseListQuery(req: Request) {
    return {
      search: typeof req.query.search === "string" ? req.query.search : undefined,
      invoiceNumber: typeof req.query.invoiceNumber === "string" ? req.query.invoiceNumber : undefined,
      salesDateFrom: typeof req.query.salesDateFrom === "string" ? req.query.salesDateFrom : undefined,
      salesDateTo: typeof req.query.salesDateTo === "string" ? req.query.salesDateTo : undefined,
      paymentStatus: typeof req.query.paymentStatus === "string" ? (req.query.paymentStatus as "DUE" | "PAID") : undefined,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      customerId: typeof req.query.customerId === "string" ? req.query.customerId : undefined,
      salesStatus: typeof req.query.salesStatus === "string" ? (req.query.salesStatus as SalesStatus) : undefined
    };
  }

  create = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.create({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId: req.body.plantId,
      customerId: req.body.customerId,
      salesDate: req.body.salesDate,
      notes: req.body.notes,
      transportNotes: req.body.transportNotes,
      idempotencyKey: req.body.idempotencyKey,
      invoiceType: req.body.invoiceType,
      receivedAmount: req.body.receivedAmount,
      transportCharge: req.body.transportCharge,
      items: req.body.items,
      ipAddress: req.ip,
      paymentMethod: req.body.paymentMethod,
      cashierId: req.body.cashierId,
      useAdvance: req.body.useAdvance
    });
    successResponse(res, result.reused ? "Sale already synced" : "Sale created", result.sale, result.reused ? StatusCodes.OK : StatusCodes.CREATED);
  };

  materialOptions = async (req: Request, res: Response): Promise<void> => {
    const rows = await this.service.listMaterialOptions({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId: String(req.query.plantId),
      includeNonSellable: req.query.includeNonSellable === "true"
    });
    successResponse(res, "Sale material options fetched", rows);
  };

  updateMaterialConfig = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.updateMaterialConfig({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      materialId: String(req.params.materialId),
      ...req.body
    });
    successResponse(res, "Material sale settings updated", row);
  };

  setMaterialValuationBaseline = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.setMaterialValuationBaseline({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      materialId: String(req.params.materialId),
      plantId: req.body.plantId,
      unitCost: req.body.unitCost,
      reason: req.body.reason
    });
    successResponse(res, "Material valuation baseline updated", row);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const rows = await this.service.list({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      ...this.parseListQuery(req),
      page: typeof req.query.page === "string" ? Number(req.query.page) : undefined,
      pageSize: typeof req.query.pageSize === "string" ? Number(req.query.pageSize) : undefined
    });
    successResponse(res, "Sales fetched", rows);
  };

  exportPdf = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.exportPdf({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      ...this.parseListQuery(req)
    });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${result.fileName}"`);
    res.status(200).send(result.pdf);
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.getById(req.auth!.tenantId, req.auth!.userId, String(req.params.id));
    successResponse(res, "Sale fetched", row);
  };

  cancel = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.cancel({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      saleId: String(req.params.id),
      idempotencyKey: req.body.idempotencyKey,
      ipAddress: req.ip
    });
    successResponse(res, "Sale cancelled", row);
  };
}
