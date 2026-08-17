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

type AuditMeta = { actorId: string; reason?: string; correlationId?: string; ipAddress?: string; userAgent?: string };

function snapshot(plan: { id: string; code: string; name: string; billingCycle: string; price: Prisma.Decimal; currency: string; trialDays: number; maxPlants: number | null; maxUsers: number | null; features: Prisma.JsonValue; status: string; isPublic: boolean; sortOrder: number }) {
  return { ...plan, price: Number(plan.price) };
}

export class SaasPlanService {
  private readonly repository = new SaasPlanRepository();
  private readonly audit = new PlatformAdminAuditRepository();

  list(filters: { status?: "ACTIVE" | "INACTIVE"; isPublic?: boolean }) {
    return this.repository.list(filters).then((rows) => rows.map(snapshot));
  }

  async create(input: PlanInput & { code: string } & AuditMeta) {
    const code = input.code.trim().toUpperCase();
    if (await this.repository.findByCode(code)) throw new AppError("Plan code already exists", 409, "SAAS_PLAN_CODE_EXISTS");
    return prisma.$transaction(async (tx) => {
      const plan = await tx.saasPlan.create({ data: { code, name: input.name, billingCycle: input.billingCycle, price: input.price, currency: input.currency.toUpperCase(), trialDays: input.trialDays, maxPlants: input.maxPlants, maxUsers: input.maxUsers, features: input.features, isPublic: input.isPublic, sortOrder: input.sortOrder } });
      await this.audit.create({ platformAdminId: input.actorId, action: "SAAS_PLAN_CREATED", entityType: "saas_plan", entityId: plan.id, newValue: snapshot(plan) as Prisma.InputJsonValue, reason: input.reason, correlationId: input.correlationId, ipAddress: input.ipAddress, userAgent: input.userAgent }, tx);
      return snapshot(plan);
    });
  }

  async update(id: string, input: Partial<PlanInput> & AuditMeta) {
    return prisma.$transaction(async (tx) => {
      const existing = await this.repository.findById(id, tx);
      if (!existing) throw new AppError("Plan not found", 404, "SAAS_PLAN_NOT_FOUND");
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
      await this.audit.create({ platformAdminId: input.actorId, action: "SAAS_PLAN_UPDATED", entityType: "saas_plan", entityId: id, oldValue: snapshot(existing) as Prisma.InputJsonValue, newValue: snapshot(plan) as Prisma.InputJsonValue, reason: input.reason, correlationId: input.correlationId, ipAddress: input.ipAddress, userAgent: input.userAgent }, tx);
      return snapshot(plan);
    });
  }

  async setStatus(id: string, status: "ACTIVE" | "INACTIVE", input: AuditMeta & { reason: string }) {
    return prisma.$transaction(async (tx) => {
      const existing = await this.repository.findById(id, tx);
      if (!existing) throw new AppError("Plan not found", 404, "SAAS_PLAN_NOT_FOUND");
      if (existing.code === "LEGACY" && status === "INACTIVE") throw new AppError("Legacy migration plan cannot be deactivated", 409, "LEGACY_PLAN_PROTECTED");
      const plan = existing.status === status ? existing : await tx.saasPlan.update({ where: { id }, data: { status } });
      if (existing.status !== status) {
        await this.audit.create({ platformAdminId: input.actorId, action: status === "ACTIVE" ? "SAAS_PLAN_ACTIVATED" : "SAAS_PLAN_DEACTIVATED", entityType: "saas_plan", entityId: id, oldValue: snapshot(existing) as Prisma.InputJsonValue, newValue: snapshot(plan) as Prisma.InputJsonValue, reason: input.reason, correlationId: input.correlationId, ipAddress: input.ipAddress, userAgent: input.userAgent }, tx);
      }
      return snapshot(plan);
    });
  }
}
