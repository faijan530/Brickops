import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { AlertsRepository } from "../repository/alerts.repository";

export class AlertsService {
  private readonly repo = new AlertsRepository();
  private readonly auditRepository = new AuditRepository();

  private async scopedPlants(tenantId: string, userId: string, plantId?: string) {
    const rows = await prisma.userPlant.findMany({ where: { tenantId, userId }, select: { plantId: true } });
    if (plantId && rows.length > 0 && !rows.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access alerts for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
    return rows.length > 0 ? rows.map((row) => row.plantId) : undefined;
  }

  async list(input: { tenantId: string; userId: string; plantId?: string; unresolvedOnly?: boolean; page?: number; pageSize?: number }) {
    const plantIds = await this.scopedPlants(input.tenantId, input.userId, input.plantId);
    const [rows, total] = await Promise.all([
      this.repo.list({ ...input, plantIds }),
      this.repo.count({ tenantId: input.tenantId, plantId: input.plantId, plantIds, unresolvedOnly: input.unresolvedOnly })
    ]);
    return { rows, total, page: input.page ?? 1, pageSize: input.pageSize ?? 20 };
  }

  async resolve(input: { tenantId: string; userId: string; roleName: string; id: string; ipAddress?: string }) {
    if (!["Owner", "Manager", "Accountant"].includes(input.roleName)) {
      throw new AppError("You are not allowed to resolve this alert", 403, "ALERT_RESOLVE_FORBIDDEN");
    }

    const alert = await this.repo.findById(input.tenantId, input.id);
    if (!alert) throw new AppError("Alert not found", 404, "ALERT_NOT_FOUND");
    if (alert.isResolved) return alert;
    const updated = await this.repo.resolve(alert.id, input.userId);
    await this.auditRepository.createLog({
      tenantId: input.tenantId,
      userId: input.userId,
      action: "ALERT_RESOLVED",
      entityType: "alert",
      entityId: updated.id,
      newValue: { resolvedAt: updated.resolvedAt, resolvedBy: updated.resolvedBy },
      ipAddress: input.ipAddress
    });
    return updated;
  }
}

