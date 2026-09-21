import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";

type LockedLogoRow = {
  logoStorageKey: string | null;
};

export class TenantLogoRepository {
  async getStorageKey(tenantId: string) {
    const row = await prisma.tenant.findFirst({
      where: { id: tenantId, deletedAt: null },
      select: { logoStorageKey: true }
    });
    if (!row) throw new AppError("Tenant not found", 404, "TENANT_NOT_FOUND");
    return row.logoStorageKey;
  }

  async swapStorageKey(input: {
    tenantId: string;
    userId: string;
    storageKey: string | null;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<LockedLogoRow[]>(Prisma.sql`
        SELECT "logoStorageKey"
        FROM "Tenant"
        WHERE "id" = ${input.tenantId}::uuid
          AND "deletedAt" IS NULL
        FOR UPDATE
      `);
      const row = rows[0];
      if (!row) throw new AppError("Tenant not found", 404, "TENANT_NOT_FOUND");

      const previousStorageKey = row.logoStorageKey;
      if (previousStorageKey === input.storageKey) return previousStorageKey;

      await tx.tenant.update({
        where: { id: input.tenantId },
        data: { logoStorageKey: input.storageKey }
      });

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          action: input.storageKey ? "TENANT_LOGO_UPDATED" : "TENANT_LOGO_REMOVED",
          entityType: "tenant",
          entityId: input.tenantId,
          oldValue: { logoAvailable: Boolean(previousStorageKey) },
          newValue: { logoAvailable: Boolean(input.storageKey) },
          ipAddress: input.ipAddress
        }
      });

      return previousStorageKey;
    });
  }
}

export const tenantLogoRepository = new TenantLogoRepository();
