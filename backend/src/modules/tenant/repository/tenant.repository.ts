import { prisma } from "../../../core/prisma/client";
import { DEFAULT_ROLES } from "../../../shared/constants/roles";
import { hashPassword } from "../../auth/utils/password";
import { AppError } from "../../../core/exceptions/app-error";

// P2A-03 product-led signup: every new tenant starts on the genuine FREE plan.
// Existing LEGACY/STARTER subscriptions are intentionally not rewritten.
const DEFAULT_SAAS_PLAN_CODE = "FREE";

export class TenantRepository {
  async getTenantById(tenantId: string) {
    return prisma.tenant.findUnique({ where: { id: tenantId } });
  }

  async getOwnerSummary(tenantId: string) {
    return prisma.user.findFirst({
      where: {
        tenantId,
        status: "ACTIVE",
        deletedAt: null,
        role: { name: "Owner" }
      },
      select: {
        id: true,
        fullName: true,
        mobile: true,
        email: true
      }
    });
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
        throw new AppError("SaaS FREE plan is not configured", 503, "SAAS_DEFAULT_PLAN_UNAVAILABLE");
      }
      if (Number(defaultPlan.price) !== 0) {
        throw new AppError("SaaS FREE plan is misconfigured", 503, "SAAS_FREE_PLAN_INVALID");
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
      const subscription = await tx.tenantSubscription.create({
        data: {
          tenantId: tenant.id,
          planId: defaultPlan.id,
          status: "ACTIVE",
          trialStartedAt: null,
          trialEndsAt: null,
          currentPeriodStart: now,
          currentPeriodEnd: null,
          graceEndsAt: null,
          cancelAtPeriodEnd: false
        }
      });

      await tx.subscriptionEvent.create({
        data: {
          tenantId: tenant.id,
          subscriptionId: subscription.id,
          eventType: "FREE_SUBSCRIPTION_STARTED",
          newStatus: subscription.status,
          reason: "Tenant registration — FREE plan",
          idempotencyKey: `tenant-registration-${tenant.id}`,
          metadata: {
            planId: defaultPlan.id,
            planCode: defaultPlan.code,
            price: 0,
            paymentMethodRequired: false
          }
        }
      });

      return { tenant, owner, onboardingStatus, subscription };
    });
  }
}
