import crypto from "crypto";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { ReportsService } from "../../reports/service/reports.service";
import { ExportsRepository } from "../repository/exports.repository";
import { buildReportPdf } from "./report-pdf";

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

export class ExportsService {
  private readonly repo = new ExportsRepository();
  private readonly reportsService = new ReportsService();
  private readonly auditRepository = new AuditRepository();

  async exportPdf(input: {
    tenantId: string;
    userId: string;
    roleName: string;
    reportType: ExportReportType;
    plantId?: string;
    dateFrom?: string;
    dateTo?: string;
    ipAddress?: string;
  }) {
    const common = {
      tenantId: input.tenantId,
      userId: input.userId,
      roleName: input.roleName,
      plantId: input.plantId,
      ipAddress: input.ipAddress
    };
    const flow = {
      ...common,
      dateFrom: input.dateFrom!,
      dateTo: input.dateTo!,
      page: 1,
      pageSize: 100
    };

    let payload: unknown;
    switch (input.reportType) {
      case "production":
        payload = await this.reportsService.production(flow);
        break;
      case "inventory":
        payload = await this.reportsService.inventory(common);
        break;
      case "sales":
        payload = await this.reportsService.sales(flow);
        break;
      case "financial":
        payload = await this.reportsService.financial(common);
        break;
      case "expenses":
        payload = await this.reportsService.expenses(flow);
        break;
      case "customers":
        payload = await this.reportsService.customers({ ...common, page: 1, pageSize: 100 });
        break;
      case "vendors":
        payload = await this.reportsService.vendors({ ...common, page: 1, pageSize: 100 });
        break;
      case "labour":
        payload = await this.reportsService.labour(flow);
        break;
      case "cashiers":
        payload = await this.reportsService.cashiers(flow);
        break;
      case "purchases":
        payload = await this.reportsService.purchases(flow);
        break;
      case "collections":
        payload = await this.reportsService.collections(flow);
        break;
      case "vendor-payments":
        payload = await this.reportsService.vendorPayments(flow);
        break;
    }

    const lines = JSON.stringify(payload).slice(0, 5000).match(/.{1,120}/g) ?? [];
    const pdf = buildReportPdf({
      title: `${input.reportType.toUpperCase()} REPORT`,
      filters: { plantId: input.plantId ?? null, dateFrom: input.dateFrom, dateTo: input.dateTo },
      lines
    });

    const queryHash = crypto
      .createHash("sha256")
      .update(JSON.stringify({ reportType: input.reportType, plantId: input.plantId, dateFrom: input.dateFrom, dateTo: input.dateTo }))
      .digest("hex");
    const fileUrl = `inline:report/${input.reportType}/${Date.now()}.pdf`;
    const exportLog = await this.repo.create({
      tenantId: input.tenantId,
      generatedBy: input.userId,
      reportType: input.reportType,
      fileUrl,
      queryHash
    });

    await this.auditRepository.createLog({
      tenantId: input.tenantId,
      userId: input.userId,
      action: "REPORT_EXPORTED",
      entityType: "report_export",
      entityId: exportLog.id,
      newValue: { reportType: input.reportType, queryHash },
      ipAddress: input.ipAddress
    });

    return { pdf, fileName: `${input.reportType}-report-${Date.now()}.pdf`, exportLog };
  }
}
