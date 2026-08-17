import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

export type PlatformAuditInput = {
  platformAdminId: string;
  tenantId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  oldValue?: Prisma.InputJsonValue;
  newValue?: Prisma.InputJsonValue;
  reason?: string;
  correlationId?: string;
  ipAddress?: string;
  userAgent?: string;
};

function normalizeJson(value: Prisma.InputJsonValue | undefined) {
  if (value === undefined) return undefined;
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

export class PlatformAdminAuditRepository {
  create(input: PlatformAuditInput, tx?: Prisma.TransactionClient) {
    const db = tx ?? prisma;
    return db.platformAdminAuditLog.create({
      data: {
        ...input,
        oldValue: normalizeJson(input.oldValue),
        newValue: normalizeJson(input.newValue)
      }
    });
  }
}
