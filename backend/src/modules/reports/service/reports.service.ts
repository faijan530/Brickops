import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { MaterialCommerceReportRepository } from "../repository/material-commerce-report.repository";
import { ReportsExtensionRepository } from "../repository/reports-extension.repository";
import { ReportsRepository } from "../repository/reports.repository";

type ReportKind =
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

type CommonReportInput = {
  tenantId: string;
  userId: string;
  roleName: string;
  plantId?: string;
  ipAddress?: string;
};

type PagedReportInput = CommonReportInput & { page?: number; pageSize?: number };
type FlowReportInput = PagedReportInput & { dateFrom: string; dateTo: string };

export class ReportsService {
  private readonly repo = new ReportsRepository();
  private readonly extensionRepo = new ReportsExtensionRepository();
  private readonly materialCommerceRepo = new MaterialCommerceReportRepository();
  private readonly auditRepository = new AuditRepository();

  private async resolveScope(input: CommonReportInput) {
    if (input.roleName === "Owner") {
      if (input.plantId) {
        const plant = await prisma.plant.findFirst({
          where: { tenantId: input.tenantId, id: input.plantId, status: "ACTIVE", deletedAt: null },
          select: { id: true }
        });
        if (!plant) throw new AppError("You are not authorized to access reports for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
      }
      return {
        tenantId: input.tenantId,
        plantId: input.plantId,
        plantIds: input.plantId ? [input.plantId] : undefined,
        accountScope: input.plantId ? ("PLANTS" as const) : ("TENANT" as const)
      };
    }

    const memberships = await prisma.userPlant.findMany({
      where: {
        tenantId: input.tenantId,
        userId: input.userId,
        isActive: true,
        plant: { status: "ACTIVE", deletedAt: null }
      },
      select: { plantId: true }
    });
    if (memberships.length === 0) throw new AppError("No active plant access is assigned to this user", 403, "PLANT_ACCESS_REQUIRED");
    if (input.plantId && !memberships.some((row) => row.plantId === input.plantId)) {
      throw new AppError("You are not authorized to access reports for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
    const plantIds = input.plantId ? [input.plantId] : memberships.map((row) => row.plantId);
    return { tenantId: input.tenantId, plantId: input.plantId, plantIds, accountScope: "PLANTS" as const };
  }

  private validateRoleAccess(roleName: string, kind: ReportKind) {
    const supervisorAllowed: ReportKind[] = ["production", "inventory", "labour"];
    const accountantAllowed: ReportKind[] = [
      "sales",
      "financial",
      "expenses",
      "customers",
      "vendors",
      "labour",
      "cashiers",
      "purchases",
      "collections",
      "vendor-payments"
    ];
    if (roleName === "Supervisor" && !supervisorAllowed.includes(kind)) {
      throw new AppError("Supervisor role cannot access this report", 403, "REPORT_ACCESS_FORBIDDEN");
    }
    if (roleName === "Accountant" && !accountantAllowed.includes(kind)) {
      throw new AppError("Accountant role cannot access this report", 403, "REPORT_ACCESS_FORBIDDEN");
    }
  }

  private page(input: { page?: number; pageSize?: number }) {
    return { page: input.page ?? 1, pageSize: input.pageSize ?? 50 };
  }

  private range(input: { dateFrom: string; dateTo: string }) {
    return { from: new Date(input.dateFrom), to: new Date(input.dateTo) };
  }

  private async logGenerated(tenantId: string, userId: string, kind: string, ipAddress?: string) {
    await this.auditRepository.createLog({
      tenantId,
      userId,
      action: "REPORT_GENERATED",
      entityType: "report",
      newValue: { reportType: kind },
      ipAddress
    });
  }

  async production(input: FlowReportInput) {
    this.validateRoleAccess(input.roleName, "production");
    const scope = await this.resolveScope(input);
    const { page, pageSize } = this.page(input);
    const { from, to } = this.range(input);
    const [rows, total] = await Promise.all([
      this.repo.production({ tenantId: input.tenantId, plantId: input.plantId, plantIds: scope.plantIds, from, to, page, pageSize }),
      this.repo.productionCount({ tenantId: input.tenantId, plantId: input.plantId, plantIds: scope.plantIds, from, to })
    ]);
    await this.logGenerated(input.tenantId, input.userId, "production", input.ipAddress);
    return { rows, total, page, pageSize };
  }

  async inventory(input: CommonReportInput) {
    this.validateRoleAccess(input.roleName, "inventory");
    const scope = await this.resolveScope(input);
    const [rawMaterials, finishedGoods] = await Promise.all([
      this.repo.inventoryRaw({ tenantId: input.tenantId, plantId: input.plantId, plantIds: scope.plantIds }),
      this.repo.inventoryFinished({ tenantId: input.tenantId, plantId: input.plantId, plantIds: scope.plantIds })
    ]);
    await this.logGenerated(input.tenantId, input.userId, "inventory", input.ipAddress);

    // Supervisor inventory access remains operational/quantity-only. Owner/Manager may
    // additionally receive the authoritative monetary valuation summary.
    if (input.roleName === "Supervisor") return { rawMaterials, finishedGoods };

    const materialCommerce = await this.materialCommerceRepo.summary(scope);
    return {
      rawMaterials,
      finishedGoods,
      rawMaterialValuation: {
        currentInventoryValue: materialCommerce.currentRawMaterialInventoryValue,
        trustedInventoryValue: materialCommerce.trustedRawMaterialInventoryValue,
        valuationCount: materialCommerce.inventoryValuationCount,
        trustedValuationCount: materialCommerce.trustedInventoryValuationCount,
        status: materialCommerce.rawMaterialInventoryValueStatus
      }
    };
  }

  async sales(input: FlowReportInput) {
    this.validateRoleAccess(input.roleName, "sales");
    const scope = await this.resolveScope(input);
    const { page, pageSize } = this.page(input);
    const { from, to } = this.range(input);
    const [rows, total] = await Promise.all([
      this.repo.sales({ tenantId: input.tenantId, plantId: input.plantId, plantIds: scope.plantIds, from, to, page, pageSize }),
      this.repo.salesCount({ tenantId: input.tenantId, plantId: input.plantId, plantIds: scope.plantIds, from, to })
    ]);
    await this.logGenerated(input.tenantId, input.userId, "sales", input.ipAddress);
    return { rows, total, page, pageSize };
  }

  async financial(input: CommonReportInput) {
    this.validateRoleAccess(input.roleName, "financial");
    const scope = await this.resolveScope(input);
    const [base, materialCommerce] = await Promise.all([
      this.extensionRepo.financialSummary(scope),
      this.materialCommerceRepo.summary(scope)
    ]);
    await this.logGenerated(input.tenantId, input.userId, "financial", input.ipAddress);
    return {
      ...base,
      materialCommerce: {
        materialResaleRevenue: materialCommerce.materialResaleRevenue,
        trustedMaterialCogs: materialCommerce.trustedMaterialCogs,
        materialResaleGrossMargin: materialCommerce.materialResaleGrossMargin,
        materialSaleLineCount: materialCommerce.materialSaleLineCount,
        trustedMaterialSaleLineCount: materialCommerce.trustedMaterialSaleLineCount,
        costStatus: materialCommerce.materialResaleCostStatus,
        currentRawMaterialInventoryValue: materialCommerce.currentRawMaterialInventoryValue,
        trustedRawMaterialInventoryValue: materialCommerce.trustedRawMaterialInventoryValue,
        inventoryValueStatus: materialCommerce.rawMaterialInventoryValueStatus
      }
    };
  }

  async expenses(input: FlowReportInput) {
    this.validateRoleAccess(input.roleName, "expenses");
    const scope = await this.resolveScope(input);
    const { page, pageSize } = this.page(input);
    const { from, to } = this.range(input);
    const [rows, total] = await Promise.all([
      this.repo.expenses({ tenantId: input.tenantId, plantId: input.plantId, plantIds: scope.plantIds, from, to, page, pageSize }),
      this.repo.expensesCount({ tenantId: input.tenantId, plantId: input.plantId, plantIds: scope.plantIds, from, to })
    ]);
    await this.logGenerated(input.tenantId, input.userId, "expenses", input.ipAddress);
    return { rows, total, page, pageSize };
  }

  async customers(input: PagedReportInput) {
    this.validateRoleAccess(input.roleName, "customers");
    const scope = await this.resolveScope(input);
    const { page, pageSize } = this.page(input);
    const data = await this.extensionRepo.customers(scope, page, pageSize);
    await this.logGenerated(input.tenantId, input.userId, "customers", input.ipAddress);
    return { ...data, page, pageSize };
  }

  async vendors(input: PagedReportInput) {
    this.validateRoleAccess(input.roleName, "vendors");
    const scope = await this.resolveScope(input);
    const { page, pageSize } = this.page(input);
    const data = await this.extensionRepo.vendors(scope, page, pageSize);
    await this.logGenerated(input.tenantId, input.userId, "vendors", input.ipAddress);
    return { ...data, page, pageSize };
  }

  async labour(input: FlowReportInput) {
    this.validateRoleAccess(input.roleName, "labour");
    const scope = await this.resolveScope(input);
    const { page, pageSize } = this.page(input);
    const data = await this.extensionRepo.labour(scope, this.range(input), page, pageSize);
    await this.logGenerated(input.tenantId, input.userId, "labour", input.ipAddress);
    return { ...data, page, pageSize };
  }

  async cashiers(input: FlowReportInput) {
    this.validateRoleAccess(input.roleName, "cashiers");
    const scope = await this.resolveScope(input);
    const { page, pageSize } = this.page(input);
    const data = await this.extensionRepo.cashiers(scope, this.range(input), page, pageSize);
    await this.logGenerated(input.tenantId, input.userId, "cashiers", input.ipAddress);
    return { ...data, page, pageSize };
  }

  async purchases(input: FlowReportInput) {
    this.validateRoleAccess(input.roleName, "purchases");
    const scope = await this.resolveScope(input);
    const { page, pageSize } = this.page(input);
    const data = await this.extensionRepo.purchases(scope, this.range(input), page, pageSize);
    await this.logGenerated(input.tenantId, input.userId, "purchases", input.ipAddress);
    return { ...data, page, pageSize };
  }

  async collections(input: FlowReportInput) {
    this.validateRoleAccess(input.roleName, "collections");
    const scope = await this.resolveScope(input);
    const { page, pageSize } = this.page(input);
    const data = await this.extensionRepo.collections(scope, this.range(input), page, pageSize);
    await this.logGenerated(input.tenantId, input.userId, "collections", input.ipAddress);
    return { ...data, page, pageSize };
  }

  async vendorPayments(input: FlowReportInput) {
    this.validateRoleAccess(input.roleName, "vendor-payments");
    const scope = await this.resolveScope(input);
    const { page, pageSize } = this.page(input);
    const data = await this.extensionRepo.vendorPayments(scope, this.range(input), page, pageSize);
    await this.logGenerated(input.tenantId, input.userId, "vendor-payments", input.ipAddress);
    return { ...data, page, pageSize };
  }
}
