import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";

const DAY_MS = 24 * 60 * 60 * 1000;
const DELETION_RECOVERY_DAYS = 7;
const DELETION_ACTIONS = [
  "TENANT_DELETION_SCHEDULED",
  "TENANT_DELETION_CANCELLED",
  "TENANT_PERMANENTLY_DELETED"
] as const;

export type TenantLifecycleStatus = "ACTIVE" | "SUSPENDED" | "DELETION_SCHEDULED" | "PERMANENTLY_DELETED";

type LifecycleMeta = {
  actorId: string;
  correlationId?: string;
  ipAddress?: string;
  userAgent?: string;
};

type LifecycleAuditValue = {
  lifecycleStatus?: TenantLifecycleStatus;
  deletionScheduledAt?: string;
  deletionEffectiveAt?: string;
  previousLifecycleStatus?: "ACTIVE" | "SUSPENDED";
};

function auditValue(value: Prisma.JsonValue | null): LifecycleAuditValue {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as LifecycleAuditValue;
}

export class TenantLifecycleService {
  private async tenantOrThrow(tenantId: string) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, businessName: true, status: true, deletedAt: true, gstin: true }
    });
    if (!tenant) throw new AppError("Tenant not found", 404, "PLATFORM_TENANT_NOT_FOUND");
    return tenant;
  }

  private async latestDeletionAudit(tenantId: string) {
    return prisma.platformAdminAuditLog.findFirst({
      where: { tenantId, action: { in: [...DELETION_ACTIONS] } },
      orderBy: { createdAt: "desc" }
    });
  }

  private async assertNoActiveProviderSubscription(tenantId: string) {
    const rows = await prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
      SELECT COUNT(*)::bigint AS "count"
      FROM billing."ProviderSubscription"
      WHERE "tenantId" = ${tenantId}::uuid
        AND "status" IN ('ACTIVE', 'AUTHENTICATED', 'PENDING')
    `);
    if (Number(rows[0]?.count ?? 0) > 0) {
      throw new AppError(
        "Cancel the active payment-provider subscription before scheduling tenant deletion",
        409,
        "TENANT_DELETE_ACTIVE_PROVIDER_SUBSCRIPTION"
      );
    }
  }

  async get(tenantId: string) {
    const tenant = await this.tenantOrThrow(tenantId);
    if (tenant.deletedAt) {
      return {
        tenantId,
        lifecycleStatus: "PERMANENTLY_DELETED" as const,
        deletedAt: tenant.deletedAt,
        deletionScheduledAt: null,
        deletionEffectiveAt: null,
        recoveryDays: DELETION_RECOVERY_DAYS
      };
    }

    const latestDeletion = await this.latestDeletionAudit(tenantId);
    if (latestDeletion?.action === "TENANT_DELETION_SCHEDULED") {
      const value = auditValue(latestDeletion.newValue);
      return {
        tenantId,
        lifecycleStatus: "DELETION_SCHEDULED" as const,
        deletionScheduledAt: value.deletionScheduledAt ?? latestDeletion.createdAt.toISOString(),
        deletionEffectiveAt: value.deletionEffectiveAt ?? null,
        previousLifecycleStatus: value.previousLifecycleStatus ?? "SUSPENDED",
        recoveryDays: DELETION_RECOVERY_DAYS
      };
    }

    return {
      tenantId,
      lifecycleStatus: tenant.status === "ACTIVE" ? "ACTIVE" as const : "SUSPENDED" as const,
      deletionScheduledAt: null,
      deletionEffectiveAt: null,
      recoveryDays: DELETION_RECOVERY_DAYS
    };
  }

  async suspend(tenantId: string, reason: string, meta: LifecycleMeta) {
    const tenant = await this.tenantOrThrow(tenantId);
    if (tenant.deletedAt) throw new AppError("Deleted tenant cannot be suspended", 409, "TENANT_ALREADY_DELETED");

    const lifecycle = await this.get(tenantId);
    if (lifecycle.lifecycleStatus === "DELETION_SCHEDULED") {
      throw new AppError("Tenant is already scheduled for deletion", 409, "TENANT_DELETION_ALREADY_SCHEDULED");
    }
    if (tenant.status === "INACTIVE") {
      throw new AppError("Tenant is already suspended", 409, "TENANT_ALREADY_SUSPENDED");
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.tenant.update({ where: { id: tenantId }, data: { status: "INACTIVE" } });
      await tx.session.updateMany({
        where: { tenantId, status: "ACTIVE" },
        data: { status: "REVOKED", revokedAt: now }
      });
      await tx.platformAdminAuditLog.create({
        data: {
          platformAdminId: meta.actorId,
          tenantId,
          action: "TENANT_SUSPENDED",
          entityType: "tenant",
          entityId: tenantId,
          oldValue: { lifecycleStatus: "ACTIVE", status: tenant.status },
          newValue: { lifecycleStatus: "SUSPENDED", status: "INACTIVE" },
          reason,
          correlationId: meta.correlationId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent
        }
      });
    });

    return this.get(tenantId);
  }

  async reactivate(tenantId: string, reason: string, meta: LifecycleMeta) {
    const tenant = await this.tenantOrThrow(tenantId);
    if (tenant.deletedAt) throw new AppError("Deleted tenant cannot be reactivated", 409, "TENANT_ALREADY_DELETED");

    const lifecycle = await this.get(tenantId);
    if (lifecycle.lifecycleStatus === "DELETION_SCHEDULED") {
      throw new AppError("Cancel scheduled deletion before reactivating the tenant", 409, "TENANT_DELETION_ALREADY_SCHEDULED");
    }
    if (tenant.status === "ACTIVE") {
      throw new AppError("Tenant is already active", 409, "TENANT_ALREADY_ACTIVE");
    }

    await prisma.$transaction(async (tx) => {
      await tx.tenant.update({ where: { id: tenantId }, data: { status: "ACTIVE" } });
      await tx.platformAdminAuditLog.create({
        data: {
          platformAdminId: meta.actorId,
          tenantId,
          action: "TENANT_REACTIVATED",
          entityType: "tenant",
          entityId: tenantId,
          oldValue: { lifecycleStatus: "SUSPENDED", status: tenant.status },
          newValue: { lifecycleStatus: "ACTIVE", status: "ACTIVE" },
          reason,
          correlationId: meta.correlationId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent
        }
      });
    });

    return this.get(tenantId);
  }

  async scheduleDeletion(tenantId: string, input: { reason: string; confirmBusinessName: string }, meta: LifecycleMeta) {
    const tenant = await this.tenantOrThrow(tenantId);
    if (tenant.deletedAt) throw new AppError("Tenant is already permanently deleted", 409, "TENANT_ALREADY_DELETED");
    if (input.confirmBusinessName !== tenant.businessName) {
      throw new AppError("Tenant name confirmation does not match", 400, "TENANT_DELETE_CONFIRMATION_MISMATCH");
    }

    const lifecycle = await this.get(tenantId);
    if (lifecycle.lifecycleStatus === "DELETION_SCHEDULED") return lifecycle;

    await this.assertNoActiveProviderSubscription(tenantId);

    const now = new Date();
    const deletionEffectiveAt = new Date(now.getTime() + DELETION_RECOVERY_DAYS * DAY_MS);
    const previousLifecycleStatus: "ACTIVE" | "SUSPENDED" = tenant.status === "ACTIVE" ? "ACTIVE" : "SUSPENDED";

    await prisma.$transaction(async (tx) => {
      await tx.tenant.update({ where: { id: tenantId }, data: { status: "INACTIVE" } });
      await tx.session.updateMany({
        where: { tenantId, status: "ACTIVE" },
        data: { status: "REVOKED", revokedAt: now }
      });
      await tx.$executeRaw(Prisma.sql`
        UPDATE billing."CheckoutSession"
        SET "status" = 'CANCELLED', "updatedAt" = ${now}
        WHERE "tenantId" = ${tenantId}::uuid
          AND "status" IN ('CREATED','PROVIDER_PENDING','AUTHORIZATION_PENDING','CONFIRMING')
      `);
      await tx.platformAdminAuditLog.create({
        data: {
          platformAdminId: meta.actorId,
          tenantId,
          action: "TENANT_DELETION_SCHEDULED",
          entityType: "tenant",
          entityId: tenantId,
          oldValue: { lifecycleStatus: previousLifecycleStatus, status: tenant.status },
          newValue: {
            lifecycleStatus: "DELETION_SCHEDULED",
            status: "INACTIVE",
            deletionScheduledAt: now.toISOString(),
            deletionEffectiveAt: deletionEffectiveAt.toISOString(),
            previousLifecycleStatus
          },
          reason: input.reason,
          correlationId: meta.correlationId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent
        }
      });
    });

    return this.get(tenantId);
  }

  async cancelDeletion(tenantId: string, reason: string, meta: LifecycleMeta) {
    const tenant = await this.tenantOrThrow(tenantId);
    if (tenant.deletedAt) throw new AppError("Permanent deletion has already completed", 409, "TENANT_ALREADY_DELETED");

    const latestDeletion = await this.latestDeletionAudit(tenantId);
    if (!latestDeletion || latestDeletion.action !== "TENANT_DELETION_SCHEDULED") {
      throw new AppError("Tenant is not scheduled for deletion", 409, "TENANT_DELETION_NOT_SCHEDULED");
    }

    const scheduled = auditValue(latestDeletion.newValue);
    const deletionEffectiveAt = scheduled.deletionEffectiveAt ? new Date(scheduled.deletionEffectiveAt) : null;
    if (!deletionEffectiveAt || Number.isNaN(deletionEffectiveAt.getTime())) {
      throw new AppError("Scheduled deletion metadata is invalid", 500, "TENANT_DELETION_METADATA_INVALID");
    }
    if (deletionEffectiveAt.getTime() <= Date.now()) {
      throw new AppError("Deletion recovery window has expired", 409, "TENANT_DELETION_RECOVERY_EXPIRED");
    }

    const restoredLifecycle = scheduled.previousLifecycleStatus === "ACTIVE" ? "ACTIVE" : "SUSPENDED";
    const restoredStatus = restoredLifecycle === "ACTIVE" ? "ACTIVE" : "INACTIVE";

    await prisma.$transaction(async (tx) => {
      await tx.tenant.update({ where: { id: tenantId }, data: { status: restoredStatus } });
      await tx.platformAdminAuditLog.create({
        data: {
          platformAdminId: meta.actorId,
          tenantId,
          action: "TENANT_DELETION_CANCELLED",
          entityType: "tenant",
          entityId: tenantId,
          oldValue: latestDeletion.newValue ?? undefined,
          newValue: { lifecycleStatus: restoredLifecycle, status: restoredStatus },
          reason,
          correlationId: meta.correlationId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent
        }
      });
    });

    return this.get(tenantId);
  }

  async finalizeDeletion(tenantId: string, input: { reason: string; confirmBusinessName: string }, meta: LifecycleMeta) {
    const tenant = await this.tenantOrThrow(tenantId);
    if (tenant.deletedAt) {
      return {
        tenantId,
        lifecycleStatus: "PERMANENTLY_DELETED" as const,
        deletedAt: tenant.deletedAt,
        alreadyFinalized: true,
        recoveryDays: DELETION_RECOVERY_DAYS
      };
    }

    const latestDeletion = await this.latestDeletionAudit(tenantId);
    if (!latestDeletion || latestDeletion.action !== "TENANT_DELETION_SCHEDULED") {
      throw new AppError("Tenant is not scheduled for deletion", 409, "TENANT_DELETION_NOT_SCHEDULED");
    }
    if (input.confirmBusinessName !== tenant.businessName) {
      throw new AppError("Tenant name confirmation does not match", 400, "TENANT_DELETE_CONFIRMATION_MISMATCH");
    }

    const scheduled = auditValue(latestDeletion.newValue);
    const deletionEffectiveAt = scheduled.deletionEffectiveAt ? new Date(scheduled.deletionEffectiveAt) : null;
    if (!deletionEffectiveAt || Number.isNaN(deletionEffectiveAt.getTime())) {
      throw new AppError("Scheduled deletion metadata is invalid", 500, "TENANT_DELETION_METADATA_INVALID");
    }
    if (deletionEffectiveAt.getTime() > Date.now()) {
      throw new AppError("Tenant deletion recovery window is still active", 409, "TENANT_DELETION_RECOVERY_ACTIVE");
    }

    await this.assertNoActiveProviderSubscription(tenantId);

    const now = new Date();
    const users = await prisma.user.findMany({ where: { tenantId }, select: { id: true } });

    await prisma.$transaction(async (tx) => {
      await tx.session.updateMany({
        where: { tenantId, status: "ACTIVE" },
        data: { status: "REVOKED", revokedAt: now }
      });

      for (const user of users) {
        await tx.user.update({
          where: { id: user.id },
          data: {
            fullName: "Deleted User",
            email: null,
            mobile: `deleted-${user.id}`,
            passwordHash: `DELETED:${user.id}`,
            status: "INACTIVE",
            deletedAt: now
          }
        });
      }

      await tx.tenantSubscription.updateMany({
        where: { tenantId },
        data: { status: "CANCELLED", cancelledAt: now, cancelAtPeriodEnd: false }
      });

      await tx.$executeRaw(Prisma.sql`
        UPDATE billing."BillingAccount"
        SET "billingName" = 'Deleted tenant',
            "billingEmail" = NULL,
            "billingMobile" = ${`deleted-${tenantId}`},
            "gstin" = NULL,
            "addressLine1" = NULL,
            "addressLine2" = NULL,
            "city" = NULL,
            "state" = NULL,
            "stateCode" = NULL,
            "postalCode" = NULL,
            "updatedAt" = ${now}
        WHERE "tenantId" = ${tenantId}::uuid
      `);

      await tx.tenant.update({
        where: { id: tenantId },
        data: {
          businessName: `Deleted Tenant ${tenantId.slice(0, 8)}`,
          businessType: null,
          gstin: null,
          status: "INACTIVE",
          deletedAt: now
        }
      });

      await tx.platformAdminAuditLog.create({
        data: {
          platformAdminId: meta.actorId,
          tenantId,
          action: "TENANT_PERMANENTLY_DELETED",
          entityType: "tenant",
          entityId: tenantId,
          oldValue: { lifecycleStatus: "DELETION_SCHEDULED", deletionEffectiveAt: deletionEffectiveAt.toISOString() },
          newValue: { lifecycleStatus: "PERMANENTLY_DELETED", deletedAt: now.toISOString(), identifiersReleased: true },
          reason: input.reason,
          correlationId: meta.correlationId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent
        }
      });
    });

    return {
      tenantId,
      lifecycleStatus: "PERMANENTLY_DELETED" as const,
      deletedAt: now,
      identifiersReleased: true,
      recoveryDays: DELETION_RECOVERY_DAYS
    };
  }
}
