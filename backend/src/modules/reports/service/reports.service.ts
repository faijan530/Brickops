import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { ReportsRepository } from "../repository/reports.repository";

export class ReportsService {
  private readonly repo = new ReportsRepository();
  private readonly auditRepository = new AuditRepository();

  private async listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({ where: { tenantId, userId }, select: { plantId: true } });
  }

  private async resolveScope(input: { tenantId: string; userId: string; plantId?: string }) {
    const plants = await this.listUserPlants(input.tenantId, input.userId);
    if (input.plantId && plants.length > 0 && !plants.some((row) => row.plantId === input.plantId)) {
      throw new AppError("You are not authorized to access reports for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
    return plants.length > 0 ? plants.map((row) => row.plantId) : undefined;
  }

  private validateRoleAccess(roleName: string, kind: "production" | "inventory" | "sales" | "financial" | "expenses") {
    if (roleName === "Supervisor" && !["production", "inventory"].includes(kind)) {
      throw new AppError("Supervisor role cannot access this report", 403, "REPORT_ACCESS_FORBIDDEN");
    }
    if (roleName === "Accountant" && !["sales", "financial", "expenses"].includes(kind)) {
      throw new AppError("Accountant role cannot access this report", 403, "REPORT_ACCESS_FORBIDDEN");
    }
  }

  private async logGenerated(tenantId: string, userId: string, kind: string, ipAddress?: string) {
    await this.auditRepository.createLog({
      tenantId,
      userId,
      action: "REPORT_GENERATED",
      entityType: "report",
      entityId: kind,
      newValue: { reportType: kind },
      ipAddress
    });
  }

  async production(input: { tenantId: string; userId: string; roleName: string; plantId?: string; dateFrom: string; dateTo: string; page?: number; pageSize?: number; ipAddress?: string }) {
    this.validateRoleAccess(input.roleName, "production");
    const plantIds = await this.resolveScope(input);
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 50;
    const [rows, total] = await Promise.all([
      this.repo.production({ tenantId: input.tenantId, plantId: input.plantId, plantIds, from: new Date(input.dateFrom), to: new Date(input.dateTo), page, pageSize }),
      this.repo.productionCount({ tenantId: input.tenantId, plantId: input.plantId, plantIds, from: new Date(input.dateFrom), to: new Date(input.dateTo) })
    ]);
    await this.logGenerated(input.tenantId, input.userId, "production", input.ipAddress);
    return { rows, total, page, pageSize };
  }

  async inventory(input: { tenantId: string; userId: string; roleName: string; plantId?: string; ipAddress?: string }) {
    this.validateRoleAccess(input.roleName, "inventory");
    const plantIds = await this.resolveScope(input);
    const [rawMaterials, finishedGoods] = await Promise.all([
      this.repo.inventoryRaw({ tenantId: input.tenantId, plantId: input.plantId, plantIds }),
      this.repo.inventoryFinished({ tenantId: input.tenantId, plantId: input.plantId, plantIds })
    ]);
    await this.logGenerated(input.tenantId, input.userId, "inventory", input.ipAddress);
    return { rawMaterials, finishedGoods };
  }

  async sales(input: { tenantId: string; userId: string; roleName: string; plantId?: string; dateFrom: string; dateTo: string; page?: number; pageSize?: number; ipAddress?: string }) {
    this.validateRoleAccess(input.roleName, "sales");
    const plantIds = await this.resolveScope(input);
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 50;
    const [rows, total] = await Promise.all([
      this.repo.sales({ tenantId: input.tenantId, plantId: input.plantId, plantIds, from: new Date(input.dateFrom), to: new Date(input.dateTo), page, pageSize }),
      this.repo.salesCount({ tenantId: input.tenantId, plantId: input.plantId, plantIds, from: new Date(input.dateFrom), to: new Date(input.dateTo) })
    ]);
    await this.logGenerated(input.tenantId, input.userId, "sales", input.ipAddress);
    return { rows, total, page, pageSize };
  }

  async financial(input: { tenantId: string; userId: string; roleName: string; ipAddress?: string }) {
    this.validateRoleAccess(input.roleName, "financial");
    const [customers, vendors, collected, paid] = await this.repo.financialSummary(input.tenantId);
    await this.logGenerated(input.tenantId, input.userId, "financial", input.ipAddress);
    return {
      customerOutstanding: Number(customers._sum.currentOutstanding ?? 0),
      vendorPayable: Number(vendors._sum.currentOutstanding ?? 0),
      paymentCollected: Number(collected._sum.amount ?? 0),
      paymentPaid: Number(paid._sum.amount ?? 0)
    };
  }

  async expenses(input: { tenantId: string; userId: string; roleName: string; plantId?: string; dateFrom: string; dateTo: string; page?: number; pageSize?: number; ipAddress?: string }) {
    this.validateRoleAccess(input.roleName, "expenses");
    const plantIds = await this.resolveScope(input);
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 50;
    const [rows, total] = await Promise.all([
      this.repo.expenses({ tenantId: input.tenantId, plantId: input.plantId, plantIds, from: new Date(input.dateFrom), to: new Date(input.dateTo), page, pageSize }),
      this.repo.expensesCount({ tenantId: input.tenantId, plantId: input.plantId, plantIds, from: new Date(input.dateFrom), to: new Date(input.dateTo) })
    ]);
    await this.logGenerated(input.tenantId, input.userId, "expenses", input.ipAddress);
    return { rows, total, page, pageSize };
  }
}
