import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { VendorService } from "../service/vendor.service";

export class VendorController {
  private readonly service = new VendorService();
  private toNumber = (value: unknown): number | undefined => {
    if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
    if (typeof value === "string") {
      const n = Number(value);
      return Number.isFinite(n) ? n : undefined;
    }
    return undefined;
  };
  create = async (req: Request, res: Response): Promise<void> => { const row = await this.service.create({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, ...req.body, ipAddress: req.ip }); successResponse(res, "Vendor created successfully", row, StatusCodes.CREATED); };
  list = async (req: Request, res: Response): Promise<void> => {
    const pageValue = req.query.page;
    const pageSizeValue = req.query.pageSize;
    const statusValue = req.query.status;
    const searchValue = req.query.search;

    const rows = await this.service.list(req.auth!.tenantId, {
      search: typeof searchValue === "string" ? searchValue : undefined,
      status: typeof statusValue === "string" ? (statusValue as "ACTIVE" | "INACTIVE" | "ALL") : undefined,
      page: this.toNumber(pageValue),
      pageSize: this.toNumber(pageSizeValue)
    });
    successResponse(res, "Vendors fetched", rows);
  };
  getById = async (req: Request, res: Response): Promise<void> => { const row = await this.service.getById(req.auth!.tenantId, String(req.params.id)); successResponse(res, "Vendor fetched", row); };
  update = async (req: Request, res: Response): Promise<void> => { await this.service.update({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, id: String(req.params.id), updates: req.body, ipAddress: req.ip }); successResponse(res, "Vendor updated successfully", {}); };
  remove = async (req: Request, res: Response): Promise<void> => { await this.service.remove({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, id: String(req.params.id), ipAddress: req.ip }); successResponse(res, "Vendor deleted successfully", {}); };
}
