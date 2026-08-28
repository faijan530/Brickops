import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { TenantBusinessDataPurgeService } from "./tenant-business-data-purge.service";

type ResetMeta = {
  actorId: string;
  correlationId?: string;
  ipAddress?: string;
  userAgent?: string;
};

type ResetJobRow = {
  id: string;
  tenantId: string;
  scope: string;
  status: string;
  reason: string;
  requestedByPlatformAdminId: string;
  idempotencyKey: string;
  rowCountManifest: Prisma.JsonValue | null;
  errorCode: string | null;
  requestedAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
  failedAt: Date | null;
};

type LockedTenant = {
  id: string;
  businessName: string;
  status: "ACTIVE" | "INACTIVE";
  deletedAt: Date | null;
};

export class TenantBusinessResetService {
  private readonly purge = new TenantBusinessDataPurgeService();

  private async tenantOrThrow(tenantId: string) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, businessName: true, status: true, deletedAt: true }
    });
    if (!tenant) throw new AppError("Tenant not found", 404, "PLATFORM_TENANT_NOT_FOUND");
    if (tenant.deletedAt) throw new AppError("Deleted tenant cannot be reset", 409, "TENANT_ALREADY_DELETED");
    return tenant;
  }

  private async latestDeletionScheduled(tenantId: string) {
    const latest = await prisma.platformAdminAuditLog.findFirst({
      where: {
        tenantId,
        action: { in: ["TENANT_DELETION_SCHEDULED", "TENANT_DELETION_CANCELLED", "TENANT_PERMANENTLY_DELETED"] }
      },
      orderBy: { createdAt: "desc" },
      select: { action: true }
    });
    return latest?.action === "TENANT_DELETION_SCHEDULED";
  }

  async preview(tenantId: string) {
    const tenant = await this.tenantOrThrow(tenantId);
    if (await this.latestDeletionScheduled(tenantId)) {
      throw new AppError("Cancel scheduled tenant deletion before resetting business data", 409, "TENANT_RESET_DELETION_SCHEDULED");
    }
    const rowCountManifest = await this.purge.preview(tenantId);
    const subscription = await prisma.tenantSubscription.findUnique({
      where: { tenantId },
      select: {
        id: true,
        status: true,
        trialStartedAt: true,
        trialEndsAt: true,
        currentPeriodStart: true,
        currentPeriodEnd: true,
        plan: { select: { code: true, name: true } }
      }
    });
    return {
      tenantId,
      businessName: tenant.businessName,
      currentStatus: tenant.status,
      scope: "FULL_BUSINESS_RESET" as const,
      rowCountManifest,
      subscription,
      preserved: [
        "tenant identity and tenant id",
        "users, roles and login identity",
        "subscription, plan, trial eligibility and billing history",
        "platform-admin lifecycle and reset audit history"
      ],
      destructive: true
    };
  }

  private async existingJob(tenantId: string, idempotencyKey: string) {
    const rows = await prisma.$queryRaw<ResetJobRow[]>(Prisma.sql`
      SELECT *
      FROM "TenantDataResetJob"
      WHERE "tenantId" = ${tenantId}::uuid AND "idempotencyKey" = ${idempotencyKey}
      LIMIT 1
    `);
    return rows[0] ?? null;
  }

  private serializeJob(job: ResetJobRow) {
    return { ...job, rowCountManifest: job.rowCountManifest ?? null };
  }

  async reset(input: {
    tenantId: string;
    reason: string;
    confirmBusinessName: string;
    confirmationText: string;
    idempotencyKey: string;
  }, meta: ResetMeta) {
    const tenant = await this.tenantOrThrow(input.tenantId);
    if (input.confirmBusinessName !== tenant.businessName) {
      throw new AppError("Tenant name confirmation does not match", 400, "TENANT_RESET_CONFIRMATION_MISMATCH");
    }
    if (input.confirmationText !== "RESET") {
      throw new AppError("Type RESET to confirm business-data reset", 400, "TENANT_RESET_KEYWORD_MISMATCH");
    }
    if (await this.latestDeletionScheduled(input.tenantId)) {
      throw new AppError("Cancel scheduled tenant deletion before resetting business data", 409, "TENANT_RESET_DELETION_SCHEDULED");
    }

    const existing = await this.existingJob(input.tenantId, input.idempotencyKey);
    if (existing) {
      if (existing.status === "COMPLETED") return this.serializeJob(existing);
      if (existing.status === "RUNNING" || existing.status === "PREVIEWED") {
        throw new AppError("A reset with this idempotency key is already in progress", 409, "TENANT_RESET_ALREADY_RUNNING");
      }
      throw new AppError("The previous reset attempt failed. Retry with a new idempotency key.", 409, "TENANT_RESET_PREVIOUSLY_FAILED");
    }

    const previewManifest = await this.purge.preview(input.tenantId);
    const jobId = randomUUID();
    const originalStatus = tenant.status;
    let quiesced = false;

    try {
      // Phase 1 is committed before the destructive purge. This makes tenant INACTIVE and
      // revokes sessions so new operational requests fail while the purge is running.
      await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`tenant-business-reset:${input.tenantId}`}, 0))`;
        const lockedRows = await tx.$queryRaw<LockedTenant[]>(Prisma.sql`
          SELECT "id", "businessName", "status"::text AS "status", "deletedAt"
          FROM "Tenant"
          WHERE "id" = ${input.tenantId}::uuid
          FOR UPDATE
        `);
        const lockedTenant = lockedRows[0];
        if (!lockedTenant) throw new AppError("Tenant not found", 404, "PLATFORM_TENANT_NOT_FOUND");
        if (lockedTenant.deletedAt) throw new AppError("Deleted tenant cannot be reset", 409, "TENANT_ALREADY_DELETED");
        if (lockedTenant.businessName !== input.confirmBusinessName) {
          throw new AppError("Tenant name changed before reset confirmation", 409, "TENANT_RESET_STALE_CONFIRMATION");
        }

        const activeJobs = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
          SELECT "id" FROM "TenantDataResetJob"
          WHERE "tenantId" = ${input.tenantId}::uuid AND "status" IN ('PREVIEWED', 'RUNNING')
          ORDER BY "requestedAt" ASC
          LIMIT 1
        `);
        if (activeJobs.length > 0) {
          throw new AppError("Another business-data reset is already in progress for this tenant", 409, "TENANT_RESET_ALREADY_RUNNING");
        }

        await tx.$executeRaw(Prisma.sql`
          INSERT INTO "TenantDataResetJob" (
            "id", "tenantId", "scope", "status", "reason", "requestedByPlatformAdminId", "idempotencyKey", "rowCountManifest", "requestedAt", "startedAt"
          ) VALUES (
            ${jobId}::uuid,
            ${input.tenantId}::uuid,
            'FULL_BUSINESS_RESET',
            'RUNNING',
            ${input.reason},
            ${meta.actorId}::uuid,
            ${input.idempotencyKey},
            ${JSON.stringify(previewManifest)}::jsonb,
            NOW(), NOW()
          )
        `);

        const now = new Date();
        await tx.tenant.update({ where: { id: input.tenantId }, data: { status: "INACTIVE" } });
        await tx.session.updateMany({
          where: { tenantId: input.tenantId, status: "ACTIVE" },
          data: { status: "REVOKED", revokedAt: now }
        });
      });
      quiesced = true;

      // Phase 2 waits out already-in-flight table writers, removes business rows atomically,
      // resets onboarding, restores the previous tenant platform status, and records audit.
      const completed = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`tenant-business-reset:${input.tenantId}`}, 0))`;
        const locked = await tx.$queryRaw<LockedTenant[]>(Prisma.sql`
          SELECT "id", "businessName", "status"::text AS "status", "deletedAt"
          FROM "Tenant"
          WHERE "id" = ${input.tenantId}::uuid
          FOR UPDATE
        `);
        const lockedTenant = locked[0];
        if (!lockedTenant) throw new AppError("Tenant not found", 404, "PLATFORM_TENANT_NOT_FOUND");
        if (lockedTenant.deletedAt) throw new AppError("Deleted tenant cannot be reset", 409, "TENANT_ALREADY_DELETED");
        if (lockedTenant.businessName !== input.confirmBusinessName) {
          throw new AppError("Tenant name changed before reset confirmation", 409, "TENANT_RESET_STALE_CONFIRMATION");
        }

        const jobRows = await tx.$queryRaw<Array<{ status: string }>>(Prisma.sql`
          SELECT "status" FROM "TenantDataResetJob" WHERE "id" = ${jobId}::uuid FOR UPDATE
        `);
        if (jobRows[0]?.status !== "RUNNING") {
          throw new AppError("Reset job is not in RUNNING state", 409, "TENANT_RESET_JOB_STATE_INVALID");
        }

        const actualManifest = await this.purge.purgeTenantBusinessDataTx(tx, input.tenantId, "RESET_KEEP_IDENTITY");
        await tx.tenant.update({ where: { id: input.tenantId }, data: { status: originalStatus } });

        await tx.$executeRaw(Prisma.sql`
          UPDATE "TenantDataResetJob"
          SET "status" = 'COMPLETED',
              "rowCountManifest" = ${JSON.stringify(actualManifest)}::jsonb,
              "completedAt" = NOW(),
              "errorCode" = NULL
          WHERE "id" = ${jobId}::uuid
        `);

        await tx.platformAdminAuditLog.create({
          data: {
            platformAdminId: meta.actorId,
            tenantId: input.tenantId,
            action: "TENANT_BUSINESS_DATA_RESET",
            entityType: "tenant",
            entityId: input.tenantId,
            oldValue: {
              businessName: lockedTenant.businessName,
              businessRowsBefore: previewManifest.total,
              tenantStatus: originalStatus
            },
            newValue: {
              scope: "FULL_BUSINESS_RESET",
              deletedBusinessRows: actualManifest.total,
              rowCountManifest: actualManifest,
              tenantPreserved: true,
              usersPreserved: true,
              subscriptionPreserved: true,
              trialEligibilityPreserved: true,
              onboardingResetToPlantSetup: true,
              sessionsRevoked: true
            } as never,
            reason: input.reason,
            correlationId: meta.correlationId,
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent
          }
        });

        return actualManifest;
      }, {
        timeout: 30000,
        maxWait: 10000
      });

      const rows = await prisma.$queryRaw<ResetJobRow[]>(Prisma.sql`
        SELECT * FROM "TenantDataResetJob" WHERE "id" = ${jobId}::uuid LIMIT 1
      `);
      const job = rows[0];
      if (!job) throw new AppError("Reset completed but job record could not be loaded", 500, "TENANT_RESET_JOB_MISSING");
      return { ...this.serializeJob(job), rowCountManifest: completed };
    } catch (error) {
      const errorCode = error instanceof AppError ? error.code : "TENANT_RESET_INTERNAL_ERROR";

      if (quiesced) {
        await prisma.tenant.updateMany({
          where: { id: input.tenantId, deletedAt: null },
          data: { status: originalStatus }
        }).catch(() => undefined);
      }

      await prisma.$executeRaw(Prisma.sql`
        UPDATE "TenantDataResetJob"
        SET "status" = 'FAILED', "failedAt" = NOW(), "errorCode" = ${errorCode}
        WHERE "id" = ${jobId}::uuid AND "status" <> 'COMPLETED'
      `).catch(() => undefined);

      await prisma.platformAdminAuditLog.create({
        data: {
          platformAdminId: meta.actorId,
          tenantId: input.tenantId,
          action: "TENANT_BUSINESS_DATA_RESET_FAILED",
          entityType: "tenant",
          entityId: input.tenantId,
          newValue: { jobId, errorCode, tenantStatusRestored: quiesced } as never,
          reason: input.reason,
          correlationId: meta.correlationId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent
        }
      }).catch(() => undefined);
      throw error;
    }
  }
}
