import crypto from "crypto";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { ReportsService } from "../../reports/service/reports.service";
import { ExportsRepository } from "../repository/exports.repository";
import { buildReportPdf } from "./report-pdf";

export class ExportsService {
  private readonly repo = new ExportsRepository();
  private readonly reportsService = new ReportsService();
  private readonly auditRepository = new AuditRepository();

  async exportPdf(input: {
    tenantId: string;
    userId: string;
    roleName: string;
    reportType: "production" | "inventory" | "sales" | "financial" | "expenses";
    plantId?: string;
    dateFrom?: string;
    dateTo?: string;
    ipAddress?: string;
  }) {
    let payload: unknown;
    if (input.reportType === "production") {
      payload = await this.reportsService.production({
        tenantId: input.tenantId,
        userId: input.userId,
        roleName: input.roleName,
        plantId: input.plantId,
        dateFrom: input.dateFrom!,
        dateTo: input.dateTo!,
        page: 1,
        pageSize: 100,
        ipAddress: input.ipAddress
      });
    } else if (input.reportType === "inventory") {
      payload = await this.reportsService.inventory({ tenantId: input.tenantId, userId: input.userId, roleName: input.roleName, plantId: input.plantId, ipAddress: input.ipAddress });
    } else if (input.reportType === "sales") {
      payload = await this.reportsService.sales({
        tenantId: input.tenantId,
        userId: input.userId,
        roleName: input.roleName,
        plantId: input.plantId,
        dateFrom: input.dateFrom!,
        dateTo: input.dateTo!,
        page: 1,
        pageSize: 100,
        ipAddress: input.ipAddress
      });
    } else if (input.reportType === "financial") {
      payload = await this.reportsService.financial({ tenantId: input.tenantId, userId: input.userId, roleName: input.roleName, ipAddress: input.ipAddress });
    } else {
      payload = await this.reportsService.expenses({
        tenantId: input.tenantId,
        userId: input.userId,
        roleName: input.roleName,
        plantId: input.plantId,
        dateFrom: input.dateFrom!,
        dateTo: input.dateTo!,
        page: 1,
        pageSize: 100,
        ipAddress: input.ipAddress
      });
    }

    const lines = JSON.stringify(payload).slice(0, 5000).match(/.{1,120}/g) ?? [];
    const pdf = buildReportPdf({
      title: `${input.reportType.toUpperCase()} REPORT`,
      filters: { plantId: input.plantId ?? null, dateFrom: input.dateFrom, dateTo: input.dateTo },
      lines
    });

    const queryHash = crypto.createHash("sha256").update(JSON.stringify({ reportType: input.reportType, plantId: input.plantId, dateFrom: input.dateFrom, dateTo: input.dateTo })).digest("hex");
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

