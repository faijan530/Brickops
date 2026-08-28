import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { config } from "../../../core/config";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { PlatformAdminAuditRepository } from "../../platform-admin/repository/platform-admin-audit.repository";
import { SaasPlanRepository, type PlanBillingUsage, type SaasPriceVersionRow } from "../repository/saas-plan.repository";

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

type PriceInput = {
  billingCycle: "MONTHLY" | "YEARLY" | "CUSTOM";
  amount: number;
  currency: string;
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

const emptyUsage = (planId: string): PlanBillingUsage => ({
  planId,
  subscriptionCount: 0,
  priceVersionCount: 0,
  providerMappedPriceCount: 0,
  checkoutCount: 0,
  providerSubscriptionCount: 0,
  invoiceCount: 0,
  changeRequestCount: 0
});

function priceSnapshot(price: SaasPriceVersionRow) {
  return {
    ...price,
    amount: Number(price.amount),
    validFrom: price.validFrom.toISOString(),
    validTo: price.validTo?.toISOString() ?? null,
    createdAt: price.createdAt.toISOString()
  };
}

function canHardDelete(plan: PlanRecord, usage: PlanBillingUsage, subscriptionCount: number) {
  return plan.code !== "LEGACY"
    && plan.code !== "FREE"
    && plan.status === "INACTIVE"
    && subscriptionCount === 0
    && usage.providerMappedPriceCount === 0
    && usage.checkoutCount === 0
    && usage.providerSubscriptionCount === 0
    && usage.invoiceCount === 0
    && usage.changeRequestCount === 0;
}

function snapshot(plan: PlanRecord, prices: SaasPriceVersionRow[] = [], usage = emptyUsage(plan.id)) {
  const { _count, ...value } = plan;
  const subscriptionCount = _count?.subscriptions ?? usage.subscriptionCount;
  const isLegacy = plan.code === "LEGACY";
  const isRetiredFree = plan.code === "FREE" && !config.ENABLE_FREE_PLAN;
  return {
    ...value,
    price: Number(plan.price),
    subscriptionCount,
    priceVersionCount: usage.priceVersionCount,
    providerMappedPriceCount: usage.providerMappedPriceCount,
    checkoutCount: usage.checkoutCount,
    changeRequestCount: usage.changeRequestCount,
    editable: !isLegacy && !isRetiredFree,
    pricingEditable: !isLegacy && plan.code !== "FREE",
    statusEditable: !isLegacy && !isRetiredFree,
    deletable: canHardDelete(plan, usage, subscriptionCount),
    prices: prices.map(priceSnapshot)
  };
}

function assertNotRetiredFree(code: string) {
  if (code === "FREE") {
    throw new AppError("Permanent FREE plans are retired", 409, "FREE_PLAN_RETIRED", {
      userMessage: "BrickOps no longer offers a permanent FREE plan. Configure trial days on a paid plan instead."
    });
  }
}

function assertInitialPrice(code: string, input: PlanInput) {
  assertNotRetiredFree(code);
  if (input.billingCycle !== "CUSTOM" && input.price <= 0) {
    throw new AppError("Paid self-serve price must be positive", 422, "SAAS_PRICE_INVALID", {
      userMessage: "Monthly and yearly paid plans must have a price greater than zero."
    });
  }
}

export class SaasPlanService {
  private readonly repository = new SaasPlanRepository();
  private readonly audit = new PlatformAdminAuditRepository();

  async list(filters: { status?: "ACTIVE" | "INACTIVE"; isPublic?: boolean }) {
    const [rows, priceRows, usageRows] = await Promise.all([
      this.repository.list(filters),
      this.repository.listPriceVersions(),
      this.repository.listBillingUsage()
    ]);
    const pricesByPlan = new Map<string, SaasPriceVersionRow[]>();
    for (const price of priceRows) pricesByPlan.set(price.planId, [...(pricesByPlan.get(price.planId) ?? []), price]);
    const usageByPlan = new Map(usageRows.map((usage) => [usage.planId, usage]));
    return rows.map((row) => snapshot(row, pricesByPlan.get(row.id) ?? [], usageByPlan.get(row.id) ?? emptyUsage(row.id)));
  }

  async create(input: PlanInput & { code: string } & AuditMeta) {
    const code = input.code.trim().toUpperCase();
    assertNotRetiredFree(code);
    if (await this.repository.findByCode(code)) {
      throw new AppError("Plan code already exists", 409, "SAAS_PLAN_CODE_EXISTS", {
        userMessage: "A plan with this code already exists. Use a different plan code."
      });
    }
    assertInitialPrice(code, input);

    return prisma.$transaction(async (tx) => {
      const currency = input.currency.toUpperCase();
      const plan = await tx.saasPlan.create({
        data: {
          code,
          name: input.name,
          billingCycle: input.billingCycle,
          price: input.price,
          currency,
          trialDays: input.trialDays,
          maxPlants: input.maxPlants,
          maxUsers: input.maxUsers,
          features: input.features,
          isPublic: input.isPublic,
          sortOrder: input.sortOrder
        }
      });
      const price = await this.repository.createImmediatePriceVersion({
        id: randomUUID(),
        planId: plan.id,
        billingCycle: input.billingCycle,
        amount: input.price,
        currency
      }, tx);

      await this.audit.create({
        platformAdminId: input.actorId,
        action: "SAAS_PLAN_CREATED",
        entityType: "saas_plan",
        entityId: plan.id,
        newValue: snapshot(plan, [price]) as Prisma.InputJsonValue,
        reason: input.reason,
        correlationId: input.correlationId,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent
      }, tx);

      return snapshot(plan, [price]);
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
      if (existing.code === "FREE" && !config.ENABLE_FREE_PLAN) {
        throw new AppError("Retired FREE plan is protected", 409, "FREE_PLAN_RETIRED", {
          userMessage: "The historical FREE plan is retired and cannot be edited or republished. Configure trials on paid plans instead."
        });
      }

      const commercialTermsChanged =
        (input.price !== undefined && Number(existing.price) !== input.price) ||
        (input.currency !== undefined && existing.currency !== input.currency.toUpperCase()) ||
        (input.billingCycle !== undefined && existing.billingCycle !== input.billingCycle);
      if (commercialTermsChanged) {
        throw new AppError("Versioned pricing must be used", 409, "SAAS_PLAN_USE_PRICE_VERSION", {
          userMessage: "Do not overwrite a plan's historical price. Add a new price version for the required billing cycle instead. New checkouts will use the new price while existing billing evidence remains unchanged."
        });
      }

      const plan = await tx.saasPlan.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.trialDays !== undefined ? { trialDays: input.trialDays } : {}),
          ...(input.maxPlants !== undefined ? { maxPlants: input.maxPlants } : {}),
          ...(input.maxUsers !== undefined ? { maxUsers: input.maxUsers } : {}),
          ...(input.features !== undefined ? { features: input.features } : {}),
          ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {})
        }
      });

      const usage = await this.repository.billingUsage(id, tx);
      const prices = (await this.repository.listPriceVersions(tx)).filter((price) => price.planId === id);
      await this.audit.create({
        platformAdminId: input.actorId,
        action: "SAAS_PLAN_UPDATED",
        entityType: "saas_plan",
        entityId: id,
        oldValue: snapshot(existing, prices, usage) as Prisma.InputJsonValue,
        newValue: snapshot(plan, prices, usage) as Prisma.InputJsonValue,
        reason: input.reason,
        correlationId: input.correlationId,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent
      }, tx);

      return snapshot(plan, prices, usage);
    });
  }

  async createPriceVersion(id: string, input: PriceInput & AuditMeta & { reason: string }) {
    return prisma.$transaction(async (tx) => {
      const plan = await this.repository.findById(id, tx);
      if (!plan) throw new AppError("Plan not found", 404, "SAAS_PLAN_NOT_FOUND", { userMessage: "This plan could not be found." });
      if (plan.code === "LEGACY") {
        throw new AppError("Legacy migration plan is protected", 409, "LEGACY_PLAN_PROTECTED", {
          userMessage: "Pricing for the Legacy migration plan cannot be changed."
        });
      }
      if (plan.code === "FREE") {
        throw new AppError("Retired FREE plan pricing is locked", 409, "FREE_PLAN_RETIRED", {
          userMessage: "The historical FREE plan is retired. Configure prices and trial days on a paid plan instead."
        });
      }
      if (input.billingCycle !== "CUSTOM" && input.amount <= 0) {
        throw new AppError("Paid self-serve price must be positive", 422, "SAAS_PRICE_INVALID", {
          userMessage: "Monthly and yearly paid prices must be greater than zero."
        });
      }

      const previousPrices = (await this.repository.listPriceVersions(tx)).filter((price) => price.planId === id && price.billingCycle === input.billingCycle && price.validTo === null);
      const price = await this.repository.createImmediatePriceVersion({
        id: randomUUID(),
        planId: id,
        billingCycle: input.billingCycle,
        amount: input.amount,
        currency: input.currency.toUpperCase()
      }, tx);

      await this.audit.create({
        platformAdminId: input.actorId,
        action: "SAAS_PRICE_VERSION_CREATED",
        entityType: "saas_price_version",
        entityId: price.id,
        oldValue: previousPrices.length ? previousPrices.map(priceSnapshot) as Prisma.InputJsonValue : undefined,
        newValue: priceSnapshot(price) as Prisma.InputJsonValue,
        reason: input.reason,
        correlationId: input.correlationId,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent
      }, tx);

      return priceSnapshot(price);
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
      if (existing.code === "FREE" && !config.ENABLE_FREE_PLAN) {
        throw new AppError("Retired FREE plan cannot be activated", 409, "FREE_PLAN_RETIRED", {
          userMessage: "BrickOps no longer offers a permanent FREE plan. Keep this historical plan disabled and configure trial days on paid plans."
        });
      }

      const plan = existing.status === status
        ? existing
        : await tx.saasPlan.update({ where: { id }, data: { status } });
      const usage = await this.repository.billingUsage(id, tx);
      const prices = (await this.repository.listPriceVersions(tx)).filter((price) => price.planId === id);

      if (existing.status !== status) {
        await this.audit.create({
          platformAdminId: input.actorId,
          action: status === "ACTIVE" ? "SAAS_PLAN_ACTIVATED" : "SAAS_PLAN_DEACTIVATED",
          entityType: "saas_plan",
          entityId: id,
          oldValue: snapshot(existing, prices, usage) as Prisma.InputJsonValue,
          newValue: snapshot(plan, prices, usage) as Prisma.InputJsonValue,
          reason: input.reason,
          correlationId: input.correlationId,
          ipAddress: input.ipAddress,
          userAgent: input.userAgent
        }, tx);
      }

      return snapshot(plan, prices, usage);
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
      if (existing.code === "FREE") {
        throw new AppError("Retired FREE plan cannot be deleted", 409, "FREE_PLAN_RETIRED", {
          userMessage: "Keep the historical FREE plan disabled so existing subscription history remains valid."
        });
      }
      if (existing.status !== "INACTIVE") {
        throw new AppError("Active plan cannot be deleted", 409, "SAAS_PLAN_MUST_BE_INACTIVE", {
          userMessage: "Disable this plan before deleting it."
        });
      }

      const usage = await this.repository.billingUsage(id, tx);
      if (!canHardDelete(existing, usage, usage.subscriptionCount)) {
        throw new AppError("Plan has billing or subscription history", 409, "SAAS_PLAN_IN_USE", {
          userMessage: "This plan has subscription, checkout, provider, invoice or plan-change history and cannot be deleted. Keep it disabled so historical billing evidence remains intact."
        });
      }

      const prices = (await this.repository.listPriceVersions(tx)).filter((price) => price.planId === id);
      await this.repository.deleteLocalPriceVersions(id, tx);
      await tx.saasPlan.delete({ where: { id } });
      await this.audit.create({
        platformAdminId: input.actorId,
        action: "SAAS_PLAN_DELETED",
        entityType: "saas_plan",
        entityId: id,
        oldValue: snapshot(existing, prices, usage) as Prisma.InputJsonValue,
        reason: input.reason,
        correlationId: input.correlationId,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent
      }, tx);

      return { id: existing.id, code: existing.code, deleted: true };
    });
  }
}
