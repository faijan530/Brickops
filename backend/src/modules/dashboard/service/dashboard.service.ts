import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { AlertsRepository } from "../../alerts/repository/alerts.repository";
import { DashboardSyncRepository } from "../../dashboard-sync/repository/dashboard-sync.repository";
import { DashboardRepository } from "../repository/dashboard.repository";

export class DashboardService {
  private readonly repo = new DashboardRepository();
  private readonly alertsRepo = new AlertsRepository();
  private readonly cacheRepo = new DashboardSyncRepository();
  private readonly auditRepository = new AuditRepository();

  private async scopedPlantIds(tenantId: string, userId: string, plantId?: string) {
    const plants = await prisma.userPlant.findMany({ where: { tenantId, userId }, select: { plantId: true } });
    if (plantId && plants.length > 0 && !plants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access dashboard for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
    return plants.length > 0 ? plants.map((row) => row.plantId) : undefined;
  }

  async summary(input: { tenantId: string; userId: string; roleName: string; plantId?: string; ipAddress?: string }) {
    const plantIds = await this.scopedPlantIds(input.tenantId, input.userId, input.plantId);
    const summary = await this.repo.getSummary({ tenantId: input.tenantId, plantId: input.plantId, plantIds });
    await this.cacheRepo.upsertCache({ tenantId: input.tenantId, userId: input.userId, dashboardType: "summary", payload: summary, ttlMinutes: 30 });
    await this.auditRepository.createLog({
      tenantId: input.tenantId,
      userId: input.userId,
      action: "DASHBOARD_VIEWED",
      entityType: "dashboard_summary",
      newValue: { roleName: input.roleName, plantId: input.plantId ?? null },
      ipAddress: input.ipAddress
    });
    return summary;
  }

  async alerts(input: { tenantId: string; userId: string; plantId?: string; unresolvedOnly?: boolean }) {
    const plantIds = await this.scopedPlantIds(input.tenantId, input.userId, input.plantId);
    const [rows, total] = await Promise.all([
      this.alertsRepo.list({ tenantId: input.tenantId, plantId: input.plantId, plantIds, unresolvedOnly: input.unresolvedOnly, page: 1, pageSize: 50 }),
      this.alertsRepo.count({ tenantId: input.tenantId, plantId: input.plantId, plantIds, unresolvedOnly: input.unresolvedOnly })
    ]);
    const payload = { rows, total, generatedAt: new Date().toISOString() };
    await this.cacheRepo.upsertCache({ tenantId: input.tenantId, userId: input.userId, dashboardType: "alerts", payload, ttlMinutes: 15 });
    return payload;
  }
}

