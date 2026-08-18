import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { PlatformAdminAuditRepository } from "../../platform-admin/repository/platform-admin-audit.repository";
import { SaasPlanRepository } from "../repository/saas-plan.repository";

type PlanInput = {
  name: string;
  billingCycle: "MONTHLY" | "YEARLY" | "CUSTOM";
  price: number;
  currency: string;
  trialDays: number;
  maxPlants?: number | null;
  maxUsers?: number | null;
  features: Record<string, boolean>;
  isPublic: boolean;
  sortOrder: number;
};

type AuditMeta = {
  actorId: string;
  reason?: string;
  correlationId?: string;
  ipAddress?: string;
  userAgent?: string;
};

type PlanRecord = {
  id: string;
  code: string;
  name: string;
  billingCycle: string;
  price: Prisma.Decimal;
  currency: string;
  trialDays: number;
  maxPlants: number | null;
  maxUsers: number | null;
  features: Prisma.JsonValue;
  status: string;
  isPublic: boolean;
  sortOrder: number;
  _count?: { subscriptions: number };
};

function snapshot(plan: PlanRecord) {
  const { _count, ...value } = plan;
  return {
    ...value,
    price: Number(plan.price),
    ...(_count ? { subscriptionCount: _count.subscriptions } : {})
  };
}

export class SaasPlanService {
  private readonly repository = new SaasPlanRepository();
  private readonly audit = new PlatformAdminAuditRepository();

  list(filters: { status?: "ACTIVE" | "INACTIVE"; isPublic?: boolean }) {
    return this.repository.list(filters).then((rows) => rows.map(snapshot));
  }

  async create(input: PlanInput & { code: string } & AuditMeta) {
    const code = input.code.trim().toUpperCase();
    if (await this.repository.findByCode(code)) {
      throw new AppError("Plan code already exists", 409, "SAAS_PLAN_CODE_EXISTS", {
        userMessage: "A plan with this code already exists. Use a different plan code."
      });
    }

    return prisma.$transaction(async (tx) => {
      const plan = await tx.saasPlan.create({
        data: {
          code,
          name: input.name,
          billingCycle: input.billingCycle,
          price: input.price,
          currency: input.currency.toUpperCase(),
          trialDays: input.trialDays,
          maxPlants: input.maxPlants,
          maxUsers: input.maxUsers,
          features: input.features,
          isPublic: input.isPublic,
          sortOrder: input.sortOrder
        }
      });

      await this.audit.create({
        platformAdminId: input.actorId,
        action: "SAAS_PLAN_CREATED",
        entityType: "saas_plan",
        entityId: plan.id,
        newValue: snapshot(plan) as Prisma.InputJsonValue,
        reason: input.reason,
        correlationId: input.correlationId,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent
      }, tx);

      return snapshot(plan);
    });
  }

  async update(id: string, input: Partial<PlanInput> & AuditMeta) {
    return prisma.$transaction(async (tx) => {
      const existing = await this.repository.findById(id, tx);
      if (!existing) throw new AppError("Plan not found", 404, "SAAS_PLAN_NOT_FOUND", { userMessage: "This plan could not be found." });
      if (existing.code === "LEGACY") {
        throw new AppError("Legacy migration plan is protected", 409, "LEGACY_PLAN_PROTECTED", {
          userMessage: "The Legacy migration plan is protected and cannot be edited."
        });
      }

      const commercialTermsChanged =
        (input.price !== undefined && Number(existing.price) !== input.price) ||
        (input.currency !== undefined && existing.currency !== input.currency.toUpperCase()) ||
        (input.billingCycle !== undefined && existing.billingCycle !== input.billingCycle);

      if (commercialTermsChanged) {
        const subscriptionCount = await this.repository.countSubscriptions(id, tx);
        if (subscriptionCount > 0) {
          throw new AppError("Commercial terms are locked after plan usage", 409, "SAAS_PLAN_COMMERCIAL_TERMS_LOCKED", {
            userMessage: "Price, currency and billing cycle cannot be changed after a plan has been used. Create a new plan version for new pricing, then disable the old plan for new sales."
          });
        }
      }

      const plan = await tx.saasPlan.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.billingCycle !== undefined ? { billingCycle: input.billingCycle } : {}),
          ...(input.price !== undefined ? { price: input.price } : {}),
          ...(input.currency !== undefined ? { currency: input.currency.toUpperCase() } : {}),
          ...(input.trialDays !== undefined ? { trialDays: input.trialDays } : {}),
          ...(input.maxPlants !== undefined ? { maxPlants: input.maxPlants } : {}),
          ...(input.maxUsers !== undefined ? { maxUsers: input.maxUsers } : {}),
          ...(input.features !== undefined ? { features: input.features } : {}),
          ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {})
        }
      });

      await this.audit.create({
        platformAdminId: input.actorId,
        action: "SAAS_PLAN_UPDATED",
        entityType: "saas_plan",
        entityId: id,
        oldValue: snapshot(existing) as Prisma.InputJsonValue,
        newValue: snapshot(plan) as Prisma.InputJsonValue,
        reason: input.reason,
        correlationId: input.correlationId,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent
      }, tx);

      return snapshot(plan);
    });
  }

  async setStatus(id: string, status: "ACTIVE" | "INACTIVE", input: AuditMeta & { reason: string }) {
    return prisma.$transaction(async (tx) => {
      const existing = await this.repository.findById(id, tx);
      if (!existing) throw new AppError("Plan not found", 404, "SAAS_PLAN_NOT_FOUND", { userMessage: "This plan could not be found." });
      if (existing.code === "LEGACY" && status === "INACTIVE") {
        throw new AppError("Legacy migration plan cannot be deactivated", 409, "LEGACY_PLAN_PROTECTED", {
          userMessage: "The Legacy migration plan must remain available for grandfathered tenants."
        });
      }

      const plan = existing.status === status
        ? existing
        : await tx.saasPlan.update({ where: { id }, data: { status } });

      if (existing.status !== status) {
        await this.audit.create({
          platformAdminId: input.actorId,
          action: status === "ACTIVE" ? "SAAS_PLAN_ACTIVATED" : "SAAS_PLAN_DEACTIVATED",
          entityType: "saas_plan",
          entityId: id,
          oldValue: snapshot(existing) as Prisma.InputJsonValue,
          newValue: snapshot(plan) as Prisma.InputJsonValue,
          reason: input.reason,
          correlationId: input.correlationId,
          ipAddress: input.ipAddress,
          userAgent: input.userAgent
        }, tx);
      }

      return snapshot(plan);
    });
  }

  async delete(id: string, input: AuditMeta & { reason: string }) {
    return prisma.$transaction(async (tx) => {
      const existing = await this.repository.findById(id, tx);
      if (!existing) throw new AppError("Plan not found", 404, "SAAS_PLAN_NOT_FOUND", { userMessage: "This plan could not be found." });
      if (existing.code === "LEGACY") {
        throw new AppError("Legacy migration plan cannot be deleted", 409, "LEGACY_PLAN_PROTECTED", {
          userMessage: "The Legacy migration plan is protected and cannot be deleted."
        });
      }
      if (existing.status !== "INACTIVE") {
        throw new AppError("Active plan cannot be deleted", 409, "SAAS_PLAN_MUST_BE_INACTIVE", {
          userMessage: "Disable this plan before deleting it."
        });
      }

      const subscriptionCount = await this.repository.countSubscriptions(id, tx);
      if (subscriptionCount > 0) {
        throw new AppError("Plan has subscription history", 409, "SAAS_PLAN_IN_USE", {
          userMessage: "This plan has subscription history and cannot be deleted. Keep it disabled so historical billing and tenant records remain intact."
        });
      }

      await tx.saasPlan.delete({ where: { id } });
      await this.audit.create({
        platformAdminId: input.actorId,
        action: "SAAS_PLAN_DELETED",
        entityType: "saas_plan",
        entityId: id,
        oldValue: snapshot(existing) as Prisma.InputJsonValue,
        reason: input.reason,
        correlationId: input.correlationId,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent
      }, tx);

      return { id: existing.id, code: existing.code, deleted: true };
    });
  }
}
