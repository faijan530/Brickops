import { prisma } from "../../../core/prisma/client";
import { DEFAULT_ROLES } from "../../../shared/constants/roles";
import { hashPassword } from "../../auth/utils/password";
import { AppError } from "../../../core/exceptions/app-error";

const DEFAULT_SAAS_PLAN_CODE = "STARTER";
const DAY_MS = 24 * 60 * 60 * 1000;

export class TenantRepository {
  async getTenantById(tenantId: string) {
    return prisma.tenant.findUnique({ where: { id: tenantId } });
  }

  async createBusinessAccount(input: {
    businessName: string;
    ownerName: string;
    mobile: string;
    password: string;
    email?: string;
    gstin?: string | null;
    businessType?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const existingUser = await tx.user.findFirst({
        where: { OR: [{ mobile: input.mobile }, ...(input.email ? [{ email: input.email.toLowerCase() }] : [])] }
      });
      if (existingUser) {
        throw new AppError("Account already exists. Please login.", 409, "AUTH_DUPLICATE_ACCOUNT");
      }

      if (input.gstin) {
        const existingTenantByGstin = await tx.tenant.findFirst({ where: { gstin: input.gstin } });
        if (existingTenantByGstin) {
          throw new AppError("GSTIN already registered", 409, "TENANT_DUPLICATE_GSTIN");
        }
      }

      const defaultPlan = await tx.saasPlan.findUnique({ where: { code: DEFAULT_SAAS_PLAN_CODE } });
      if (!defaultPlan || defaultPlan.status !== "ACTIVE") {
        throw new AppError("SaaS default plan is not configured", 503, "SAAS_DEFAULT_PLAN_UNAVAILABLE");
      }

      const tenant = await tx.tenant.create({
        data: {
          businessName: input.businessName,
          businessType: input.businessType ?? "Brick Manufacturing",
          gstin: input.gstin ?? null
        }
      });

      const roles = await Promise.all(
        DEFAULT_ROLES.map((name) => tx.role.create({ data: { tenantId: tenant.id, name, permissions: [] } }))
      );
      const ownerRole = roles.find((role) => role.name === "Owner");
      if (!ownerRole) throw new Error("Owner role not seeded");

      const passwordHash = await hashPassword(input.password);
      const owner = await tx.user.create({
        data: {
          tenantId: tenant.id,
          fullName: input.ownerName,
          mobile: input.mobile,
          email: input.email?.toLowerCase(),
          passwordHash,
          roleId: ownerRole.id
        },
        include: { role: true }
      });

      const onboardingStatus = await tx.onboardingStatus.create({
        data: {
          tenantId: tenant.id,
          plantSetupCompleted: false,
          masterSetupCompleted: false,
          completed: false,
          nextStep: "PLANT_SETUP"
        }
      });

      const now = new Date();
      const trialEndsAt = defaultPlan.trialDays > 0 ? new Date(now.getTime() + defaultPlan.trialDays * DAY_MS) : null;
      const subscription = await tx.tenantSubscription.create({
        data: {
          tenantId: tenant.id,
          planId: defaultPlan.id,
          status: defaultPlan.trialDays > 0 ? "TRIAL" : "ACTIVE",
          trialStartedAt: defaultPlan.trialDays > 0 ? now : null,
          trialEndsAt,
          currentPeriodStart: defaultPlan.trialDays > 0 ? null : now
        }
      });

      await tx.subscriptionEvent.create({
        data: {
          tenantId: tenant.id,
          subscriptionId: subscription.id,
          eventType: defaultPlan.trialDays > 0 ? "TRIAL_STARTED" : "SUBSCRIPTION_ACTIVATED",
          newStatus: subscription.status,
          reason: "Tenant registration",
          idempotencyKey: `tenant-registration-${tenant.id}`,
          metadata: {
            planId: defaultPlan.id,
            planCode: defaultPlan.code,
            trialDays: defaultPlan.trialDays,
            trialEndsAt: trialEndsAt?.toISOString() ?? null
          }
        }
      });

      return { tenant, owner, onboardingStatus, subscription };
    });
  }
}
