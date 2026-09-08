import { prisma } from "../../../core/prisma/client";
import { auditLogger } from "../../../core/logger";

export class AuditRepository {
  async createLog(input: {
    tenantId?: string;
    userId?: string;
    plantId?: string;
    action: string;
    entityType: string;
    entityId?: string;
    oldValue?: unknown;
    newValue?: unknown;
    ipAddress?: string;
  }): Promise<void> {
    await prisma.auditLog.create({
      data: {
        tenantId: input.tenantId,
        userId: input.userId,
        plantId: input.plantId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        oldValue: input.oldValue as never,
        newValue: input.newValue as never,
        ipAddress: input.ipAddress
      }
    });

    auditLogger({
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      tenantId: input.tenantId,
      userId: input.userId,
      metadata: {
        plantId: input.plantId,
        ipAddress: input.ipAddress
      }
    });
  }
}
