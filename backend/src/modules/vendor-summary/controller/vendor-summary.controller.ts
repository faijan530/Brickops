import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { VendorSummaryService } from "../service/vendor-summary.service";

export class VendorSummaryController {
  private readonly service = new VendorSummaryService();
  private toNumber = (value: unknown): number | undefined => {
    if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
    if (typeof value === "string") {
      const n = Number(value);
      return Number.isFinite(n) ? n : undefined;
    }
    return undefined;
  };

  getByVendor = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.getByVendor(req.auth!.tenantId, String(req.params.vendorId));
    successResponse(res, "Vendor summary fetched", row);
  };

  listOutstanding = async (req: Request, res: Response): Promise<void> => {
    const rows = await this.service.listOutstanding(
      req.auth!.tenantId,
      this.toNumber(req.query.page),
      this.toNumber(req.query.pageSize)
    );
    successResponse(res, "Vendor outstanding summary fetched", rows);
  };

  getDashboard = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getDashboard(req.auth!.tenantId);
    successResponse(res, "Vendor financial dashboard fetched", data);
  };
}
