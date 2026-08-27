import { Prisma } from "@prisma/client";
import { config } from "../../../core/config";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";

const DAY_MS = 24 * 60 * 60 * 1000;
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

type BillingDeletionGuardRow = {
  activeProviderSubscriptions: bigint;
  openCheckouts: bigint;
  openPlanChanges: bigint;
};

type LockedTenantRow = {
  status: "ACTIVE" | "INACTIVE";
  deletedAt: Date | null;
};

function auditValue(value: Prisma.JsonValue | null): LifecycleAuditValue {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as LifecycleAuditValue;
}

export class TenantLifecycleService {
  private get recoveryDays(): number {
    if (process.env.TENANT_DELETION_RECOVERY_DAYS !== undefined) {
      const parsed = Number.parseInt(process.env.TENANT_DELETION_RECOVERY_DAYS, 10);
      if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 90) return parsed;
    }
    return config.TENANT_DELETION_RECOVERY_DAYS;
  }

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

  private async latestDeletionAuditTx(tx: Prisma.TransactionClient, tenantId: string) {
    return tx.platformAdminAuditLog.findFirst({
      where: { tenantId, action: { in: [...DELETION_ACTIONS] } },
      orderBy: { createdAt: "desc" }
    });
  }

  private async lockTenant(tx: Prisma.TransactionClient, tenantId: string): Promise<LockedTenantRow> {
    const rows = await tx.$queryRaw<LockedTenantRow[]>(Prisma.sql`
      SELECT "status"::text AS "status", "deletedAt"
      FROM public."Tenant"
      WHERE "id" = ${tenantId}::uuid
      FOR UPDATE
    `);
    const tenant = rows[0];
    if (!tenant) throw new AppError("Tenant not found", 404, "PLATFORM_TENANT_NOT_FOUND");
    return tenant;
  }

  private async assertDeletionBillingSafe(tenantId: string) {
    const rows = await prisma.$queryRaw<BillingDeletionGuardRow[]>(Prisma.sql`
      SELECT
        (SELECT COUNT(*)::bigint
           FROM billing."ProviderSubscription"
          WHERE "tenantId" = ${tenantId}::uuid
            AND "status" IN ('ACTIVE', 'AUTHENTICATED', 'PENDING')) AS "activeProviderSubscriptions",
        (SELECT COUNT(*)::bigint
           FROM billing."CheckoutSession"
          WHERE "tenantId" = ${tenantId}::uuid
            AND "status" IN ('CREATED', 'PROVIDER_PENDING', 'AUTHORIZATION_PENDING', 'CONFIRMING')) AS "openCheckouts",
        (SELECT COUNT(*)::bigint
           FROM billing."SubscriptionChangeRequest"
          WHERE "tenantId" = ${tenantId}::uuid
            AND "status" IN ('PENDING', 'PROVIDER_PENDING', 'AWAITING_AUTH', 'SCHEDULED')) AS "openPlanChanges"
    `);
    const state = rows[0] ?? { activeProviderSubscriptions: 0n, openCheckouts: 0n, openPlanChanges: 0n };

    if (Number(state.activeProviderSubscriptions) > 0) {
      throw new AppError(
        "Cancel the active payment-provider subscription before scheduling tenant deletion",
        409,
        "TENANT_DELETE_ACTIVE_PROVIDER_SUBSCRIPTION"
      );
    }
    if (Number(state.openCheckouts) > 0) {
      throw new AppError(
        "Resolve or let the open subscription checkout expire before scheduling tenant deletion",
        409,
        "TENANT_DELETE_OPEN_CHECKOUT"
      );
    }
    if (Number(state.openPlanChanges) > 0) {
      throw new AppError(
        "Resolve the pending subscription plan change before scheduling tenant deletion",
        409,
        "TENANT_DELETE_OPEN_PLAN_CHANGE"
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
        recoveryDays: this.recoveryDays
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
        recoveryDays: this.recoveryDays
      };
    }

    return {
      tenantId,
      lifecycleStatus: tenant.status === "ACTIVE" ? "ACTIVE" as const : "SUSPENDED" as const,
      deletionScheduledAt: null,
      deletionEffectiveAt: null,
      recoveryDays: this.recoveryDays
    };
  }

  async suspend(tenantId: string, reason: string, meta: LifecycleMeta) {
    const now = new Date();
    await prisma.$transaction(async (tx) => {
      const tenant = await this.lockTenant(tx, tenantId);
      if (tenant.deletedAt) throw new AppError("Deleted tenant cannot be suspended", 409, "TENANT_ALREADY_DELETED");

      const latestDeletion = await this.latestDeletionAuditTx(tx, tenantId);
      if (latestDeletion?.action === "TENANT_DELETION_SCHEDULED") {
        throw new AppError("Tenant is already scheduled for deletion", 409, "TENANT_DELETION_ALREADY_SCHEDULED");
      }
      if (tenant.status === "INACTIVE") {
        throw new AppError("Tenant is already suspended", 409, "TENANT_ALREADY_SUSPENDED");
      }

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
    await prisma.$transaction(async (tx) => {
      const tenant = await this.lockTenant(tx, tenantId);
      if (tenant.deletedAt) throw new AppError("Deleted tenant cannot be reactivated", 409, "TENANT_ALREADY_DELETED");

      const latestDeletion = await this.latestDeletionAuditTx(tx, tenantId);
      if (latestDeletion?.action === "TENANT_DELETION_SCHEDULED") {
        throw new AppError("Cancel scheduled deletion before reactivating the tenant", 409, "TENANT_DELETION_ALREADY_SCHEDULED");
      }
      if (tenant.status === "ACTIVE") {
        throw new AppError("Tenant is already active", 409, "TENANT_ALREADY_ACTIVE");
      }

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

    await this.assertDeletionBillingSafe(tenantId);

    const now = new Date();
    const deletionEffectiveAt = new Date(now.getTime() + this.recoveryDays * DAY_MS);
    const previousLifecycleStatus: "ACTIVE" | "SUSPENDED" = tenant.status === "ACTIVE" ? "ACTIVE" : "SUSPENDED";

    await prisma.$transaction(async (tx) => {
      const lockedTenant = await this.lockTenant(tx, tenantId);
      if (lockedTenant.deletedAt) throw new AppError("Tenant is already permanently deleted", 409, "TENANT_ALREADY_DELETED");

      const latestDeletion = await this.latestDeletionAuditTx(tx, tenantId);
      if (latestDeletion?.action === "TENANT_DELETION_SCHEDULED") return;

      const lockedPreviousLifecycleStatus: "ACTIVE" | "SUSPENDED" = lockedTenant.status === "ACTIVE" ? "ACTIVE" : "SUSPENDED";
      await tx.tenant.update({ where: { id: tenantId }, data: { status: "INACTIVE" } });
      await tx.session.updateMany({
        where: { tenantId, status: "ACTIVE" },
        data: { status: "REVOKED", revokedAt: now }
      });
      await tx.platformAdminAuditLog.create({
        data: {
          platformAdminId: meta.actorId,
          tenantId,
          action: "TENANT_DELETION_SCHEDULED",
          entityType: "tenant",
          entityId: tenantId,
          oldValue: { lifecycleStatus: lockedPreviousLifecycleStatus, status: lockedTenant.status },
          newValue: {
            lifecycleStatus: "DELETION_SCHEDULED",
            status: "INACTIVE",
            deletionScheduledAt: now.toISOString(),
            deletionEffectiveAt: deletionEffectiveAt.toISOString(),
            previousLifecycleStatus: lockedPreviousLifecycleStatus
          },
          reason: input.reason,
          correlationId: meta.correlationId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent
        }
      });
    });

    void previousLifecycleStatus;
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

    await prisma.$transaction(async (tx) => {
      const lockedTenant = await this.lockTenant(tx, tenantId);
      if (lockedTenant.deletedAt) throw new AppError("Permanent deletion has already completed", 409, "TENANT_ALREADY_DELETED");

      const latestLockedDeletion = await this.latestDeletionAuditTx(tx, tenantId);
      if (!latestLockedDeletion || latestLockedDeletion.action !== "TENANT_DELETION_SCHEDULED") {
        throw new AppError("Tenant is not scheduled for deletion", 409, "TENANT_DELETION_NOT_SCHEDULED");
      }

      const lockedScheduled = auditValue(latestLockedDeletion.newValue);
      const lockedEffectiveAt = lockedScheduled.deletionEffectiveAt ? new Date(lockedScheduled.deletionEffectiveAt) : null;
      if (!lockedEffectiveAt || Number.isNaN(lockedEffectiveAt.getTime())) {
        throw new AppError("Scheduled deletion metadata is invalid", 500, "TENANT_DELETION_METADATA_INVALID");
      }
      if (lockedEffectiveAt.getTime() <= Date.now()) {
        throw new AppError("Deletion recovery window has expired", 409, "TENANT_DELETION_RECOVERY_EXPIRED");
      }

      const restoredLifecycle = lockedScheduled.previousLifecycleStatus === "ACTIVE" ? "ACTIVE" : "SUSPENDED";
      const restoredStatus = restoredLifecycle === "ACTIVE" ? "ACTIVE" : "INACTIVE";
      await tx.tenant.update({ where: { id: tenantId }, data: { status: restoredStatus } });
      await tx.platformAdminAuditLog.create({
        data: {
          platformAdminId: meta.actorId,
          tenantId,
          action: "TENANT_DELETION_CANCELLED",
          entityType: "tenant",
          entityId: tenantId,
          oldValue: {
            lifecycleStatus: "DELETION_SCHEDULED",
            deletionEffectiveAt: lockedEffectiveAt.toISOString(),
            previousLifecycleStatus: lockedScheduled.previousLifecycleStatus ?? "SUSPENDED"
          },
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
        recoveryDays: this.recoveryDays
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

    await this.assertDeletionBillingSafe(tenantId);

    const now = new Date();
    const transactionResult = await prisma.$transaction(async (tx) => {
      const lockedTenant = await this.lockTenant(tx, tenantId);
      if (lockedTenant.deletedAt) return { alreadyFinalized: true, deletedAt: lockedTenant.deletedAt };

      const latestLockedDeletion = await this.latestDeletionAuditTx(tx, tenantId);
      if (!latestLockedDeletion || latestLockedDeletion.action !== "TENANT_DELETION_SCHEDULED") {
        throw new AppError("Tenant is not scheduled for deletion", 409, "TENANT_DELETION_NOT_SCHEDULED");
      }

      const lockedScheduled = auditValue(latestLockedDeletion.newValue);
      const lockedEffectiveAt = lockedScheduled.deletionEffectiveAt ? new Date(lockedScheduled.deletionEffectiveAt) : null;
      if (!lockedEffectiveAt || Number.isNaN(lockedEffectiveAt.getTime())) {
        throw new AppError("Scheduled deletion metadata is invalid", 500, "TENANT_DELETION_METADATA_INVALID");
      }
      if (lockedEffectiveAt.getTime() > Date.now()) {
        throw new AppError("Tenant deletion recovery window is still active", 409, "TENANT_DELETION_RECOVERY_ACTIVE");
      }

      const users = await tx.user.findMany({ where: { tenantId }, select: { id: true } });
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
          oldValue: { lifecycleStatus: "DELETION_SCHEDULED", deletionEffectiveAt: lockedEffectiveAt.toISOString() },
          newValue: { lifecycleStatus: "PERMANENTLY_DELETED", deletedAt: now.toISOString(), identifiersReleased: true },
          reason: input.reason,
          correlationId: meta.correlationId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent
        }
      });

      return { alreadyFinalized: false, deletedAt: now };
    });

    if (transactionResult.alreadyFinalized) {
      return {
        tenantId,
        lifecycleStatus: "PERMANENTLY_DELETED" as const,
        deletedAt: transactionResult.deletedAt,
        alreadyFinalized: true,
        recoveryDays: this.recoveryDays
      };
    }

    return {
      tenantId,
      lifecycleStatus: "PERMANENTLY_DELETED" as const,
      deletedAt: transactionResult.deletedAt,
      identifiersReleased: true,
      recoveryDays: this.recoveryDays
    };
  }
}
