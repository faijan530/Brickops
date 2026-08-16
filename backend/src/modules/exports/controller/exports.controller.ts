import { Request, Response } from "express";
import { ExportsService } from "../service/exports.service";

type ExportReportType =
  | "production"
  | "inventory"
  | "sales"
  | "financial"
  | "expenses"
  | "customers"
  | "vendors"
  | "labour"
  | "cashiers"
  | "purchases"
  | "collections"
  | "vendor-payments";

export class ExportsController {
  private readonly service = new ExportsService();

  exportPdf = async (req: Request, res: Response) => {
    const result = await this.service.exportPdf({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      roleName: req.auth!.roleName,
      reportType: req.query.reportType as ExportReportType,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      dateFrom: typeof req.query.dateFrom === "string" ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === "string" ? req.query.dateTo : undefined,
      ipAddress: req.ip
    });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${result.fileName}"`);
    res.setHeader("X-Report-Export-Id", result.exportLog.id);
    res.send(result.pdf);
  };
}
