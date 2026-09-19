import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { LabourService } from "../service/labour.service";

function getIp(req: Request): string | undefined {
  if (typeof req.ip === "string") return req.ip;
  return undefined;
}

function getId(req: Request): string {
  const raw = req.params.id;
  if (Array.isArray(raw)) return raw[0];
  return String(raw);
}

export class LabourController {
  private readonly service = new LabourService();

  listLabours = async (req: Request, res: Response) => {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 50;
    const plantId = typeof req.query.plantId === "string" ? req.query.plantId : undefined;
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const search = typeof req.query.search === "string" ? req.query.search : undefined;

    const result = await this.service.listLabours({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      page,
      pageSize,
      plantId,
      status,
      search
    });

    successResponse(res, "Labourers fetched successfully", result);
  };

  getLabourById = async (req: Request, res: Response) => {
    const id = getId(req);
    const labour = await this.service.getLabourById(req.auth!.tenantId, req.auth!.userId, id);
    successResponse(res, "Labourer details fetched", labour);
  };

  createLabour = async (req: Request, res: Response) => {
    const input = req.body;
    const result = await this.service.createLabour({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      ipAddress: getIp(req),
      ...input
    });
    successResponse(res, "Labourer created successfully", result, StatusCodes.CREATED);
  };

  updateLabour = async (req: Request, res: Response) => {
    const id = getId(req);
    const input = req.body;
    const updated = await this.service.updateLabour({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      id,
      ipAddress: getIp(req),
      ...input
    });
    successResponse(res, "Labourer updated successfully", updated);
  };

  createWorkEntry = async (req: Request, res: Response) => {
    const input = req.body;
    const result = await this.service.createWorkEntry({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      ipAddress: getIp(req),
      ...input
    });
    successResponse(
      res,
      result.reused ? "Work entry already synced" : "Labour work entry created successfully",
      result,
      result.reused ? StatusCodes.OK : StatusCodes.CREATED
    );
  };

  createBulkWorkEntries = async (req: Request, res: Response) => {
    const input = req.body;
    const result = await this.service.createBulkWorkEntries({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      ipAddress: getIp(req),
      ...input
    });
    successResponse(
      res,
      result.reused ? "Bulk work entries already synced" : `${result.count} labour work entries created successfully`,
      result,
      result.reused ? StatusCodes.OK : StatusCodes.CREATED
    );
  };

  reverseWorkEntry = async (req: Request, res: Response) => {
    const id = getId(req);
    const { reason } = req.body;
    const result = await this.service.reverseWorkEntry({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      workEntryId: id,
      reason,
      ipAddress: getIp(req)
    });
    successResponse(res, "Work entry reversed successfully", result);
  };

  listWorkEntries = async (req: Request, res: Response) => {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 50;
    const plantId = typeof req.query.plantId === "string" ? req.query.plantId : undefined;
    const labourId = typeof req.query.labourId === "string" ? req.query.labourId : undefined;
    const productionId = typeof req.query.productionId === "string" ? req.query.productionId : undefined;
    const categoryId = typeof req.query.categoryId === "string" ? req.query.categoryId : undefined;
    const entryMode = typeof req.query.entryMode === "string" ? (req.query.entryMode as never) : undefined;
    const fromDate = typeof req.query.fromDate === "string" ? req.query.fromDate : undefined;
    const toDate = typeof req.query.toDate === "string" ? req.query.toDate : undefined;

    const result = await this.service.listWorkEntries({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      page,
      pageSize,
      plantId,
      labourId,
      productionId,
      categoryId,
      entryMode,
      fromDate,
      toDate
    });
    successResponse(res, "Work entries fetched successfully", result);
  };

  createPayment = async (req: Request, res: Response) => {
    const input = req.body;
    const result = await this.service.createPayment({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      ipAddress: getIp(req),
      ...input
    });
    successResponse(
      res,
      result.reused ? "Labour payment already synced" : "Labour payment recorded successfully",
      result,
      result.reused ? StatusCodes.OK : StatusCodes.CREATED
    );
  };

  reversePayment = async (req: Request, res: Response) => {
    const id = getId(req);
    const { reason } = req.body;
    const result = await this.service.reversePayment({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      paymentId: id,
      reason,
      ipAddress: getIp(req)
    });
    successResponse(res, "Labour payment reversed successfully", result);
  };

  listPayments = async (req: Request, res: Response) => {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 50;
    const plantId = typeof req.query.plantId === "string" ? req.query.plantId : undefined;
    const labourId = typeof req.query.labourId === "string" ? req.query.labourId : undefined;
    const paymentMethod = typeof req.query.paymentMethod === "string" ? (req.query.paymentMethod as never) : undefined;
    const cashierId = typeof req.query.cashierId === "string" ? req.query.cashierId : undefined;
    const fromDate = typeof req.query.fromDate === "string" ? req.query.fromDate : undefined;
    const toDate = typeof req.query.toDate === "string" ? req.query.toDate : undefined;

    const result = await this.service.listPayments({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      page,
      pageSize,
      plantId,
      labourId,
      paymentMethod,
      cashierId,
      fromDate,
      toDate
    });
    successResponse(res, "Labour payments fetched successfully", result);
  };

  getLedger = async (req: Request, res: Response) => {
    const id = getId(req);
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 50;
    const fromDate = typeof req.query.fromDate === "string" ? req.query.fromDate : undefined;
    const toDate = typeof req.query.toDate === "string" ? req.query.toDate : undefined;
    const entryType = typeof req.query.entryType === "string" ? req.query.entryType : undefined;

    const result = await this.service.getLedger({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      labourId: id,
      page,
      pageSize,
      fromDate,
      toDate,
      entryType
    });
    successResponse(res, "Labour account ledger fetched successfully", result);
  };

  getOverview = async (req: Request, res: Response) => {
    const plantId = typeof req.query.plantId === "string" ? req.query.plantId : undefined;
    const overview = await this.service.getOverview(req.auth!.tenantId, req.auth!.userId, plantId);
    successResponse(res, "Labour overview fetched successfully", overview);
  };

  getOutstandingReport = async (req: Request, res: Response) => {
    const plantId = typeof req.query.plantId === "string" ? req.query.plantId : undefined;
    const report = await this.service.getOutstandingReport(req.auth!.tenantId, req.auth!.userId, plantId);
    successResponse(res, "Labour outstanding report fetched successfully", report);
  };

  getCategoryCostReport = async (req: Request, res: Response) => {
    const plantId = typeof req.query.plantId === "string" ? req.query.plantId : undefined;
    const fromDate = typeof req.query.fromDate === "string" ? req.query.fromDate : undefined;
    const toDate = typeof req.query.toDate === "string" ? req.query.toDate : undefined;

    const report = await this.service.getCategoryCostReport(req.auth!.tenantId, req.auth!.userId, plantId, fromDate, toDate);
    successResponse(res, "Category-wise labour cost report fetched successfully", report);
  };
}
