import { Prisma } from "@prisma/client";
import { config } from "../../../core/config";
import { prisma } from "../../../core/prisma/client";
import { DEFAULT_ROLES } from "../../../shared/constants/roles";
import { hashPassword } from "../../auth/utils/password";
import { AppError } from "../../../core/exceptions/app-error";

type CurrentPublicPriceRow = {
  id: string;
  amount: Prisma.Decimal;
  currency: string;
};

export type TenantProfileUpdateInput = {
  businessName?: string;
  legalName?: string | null;
  address?: string | null;
  state?: string | null;
  district?: string | null;
  pincode?: string | null;
  mobile?: string | null;
  email?: string | null;
  gstin?: string | null;
  defaultTimezone?: string;
  defaultLocale?: string;
};

const tenantProfileSelect = {
  id: true,
  businessName: true,
  legalName: true,
  businessType: true,
  gstin: true,
  address: true,
  state: true,
  district: true,
  pincode: true,
  mobile: true,
  email: true,
  defaultTimezone: true,
  defaultLocale: true,
  status: true,
  createdAt: true,
  updatedAt: true
} satisfies Prisma.TenantSelect;

function addUtcDays(start: Date, days: number) {
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + days);
  return end;
}

export class TenantRepository {
  async getTenantById(tenantId: string) {
    return prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        businessName: true,
        legalName: true,
        businessType: true,
        gstin: true,
        address: true,
        state: true,
        district: true,
        pincode: true,
        mobile: true,
        email: true,
        defaultTimezone: true,
        defaultLocale: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        deletedAt: true
      }
    });
  }

  async getTenantProfile(tenantId: string) {
    return prisma.tenant.findFirst({
      where: { id: tenantId, deletedAt: null },
      select: tenantProfileSelect
    });
  }

  async updateTenantProfile(tenantId: string, updates: TenantProfileUpdateInput) {
    if (updates.gstin) {
      const duplicate = await prisma.tenant.findFirst({
        where: {
          gstin: updates.gstin,
          id: { not: tenantId },
          deletedAt: null
        },
        select: { id: true }
      });
      if (duplicate) {
        throw new AppError("GSTIN already registered", 409, "TENANT_DUPLICATE_GSTIN");
      }
    }

    try {
      return await prisma.tenant.update({
        where: { id: tenantId },
        data: updates,
        select: tenantProfileSelect
      });
    } catch (error) {
      if (
        error
        && typeof error === "object"
        && "code" in error
        && (error as { code?: string }).code === "P2002"
      ) {
        throw new AppError("GSTIN already registered", 409, "TENANT_DUPLICATE_GSTIN");
      }
      throw error;
    }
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
    planCode: string;
    billingCycle: "MONTHLY" | "YEARLY";
  }) {
    const passwordHash = await hashPassword(input.password);

    return prisma.$transaction(
      async (tx) => {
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

        const normalizedPlanCode = input.planCode.trim().toUpperCase();
        if (normalizedPlanCode === "LEGACY" || (normalizedPlanCode === "FREE" && !config.ENABLE_FREE_PLAN)) {
          throw new AppError("Selected plan is not available for new registration", 422, "SAAS_PLAN_NOT_SELF_SERVE", {
            userMessage: "Please choose one of the current BrickOps paid plans."
          });
        }

        const selectedPlan = await tx.saasPlan.findUnique({ where: { code: normalizedPlanCode } });
        const isEnabledFreePlan = normalizedPlanCode === "FREE" && config.ENABLE_FREE_PLAN;
        if (!selectedPlan || (!isEnabledFreePlan && (selectedPlan.status !== "ACTIVE" || !selectedPlan.isPublic))) {
          throw new AppError("Selected plan is unavailable", 404, "SAAS_PLAN_NOT_AVAILABLE", {
            userMessage: "This plan is no longer available. Please refresh pricing and choose another plan."
          });
        }

        const currentPrices = await tx.$queryRaw<CurrentPublicPriceRow[]>(Prisma.sql`
          SELECT v."id", v."amount", v."currency"
          FROM billing."SaasPriceVersion" v
          WHERE v."planId" = ${selectedPlan.id}::uuid
            AND v."billingCycle" = ${input.billingCycle}::public."SaasBillingCycle"
            AND v."validFrom" <= CURRENT_TIMESTAMP
            AND (v."validTo" IS NULL OR v."validTo" > CURRENT_TIMESTAMP)
          ORDER BY v."isDefault" DESC, v."version" DESC
          LIMIT 1
        `);
        const selectedPrice = currentPrices[0];
        if (!selectedPrice || (!isEnabledFreePlan && Number(selectedPrice.amount) <= 0) || (isEnabledFreePlan && Number(selectedPrice.amount) !== 0)) {
          throw new AppError("Selected plan price is unavailable", 409, "SAAS_PLAN_PRICE_NOT_AVAILABLE", {
            userMessage: "The selected billing option is currently unavailable. Please choose another billing option or contact BrickOps."
          });
        }

        const tenant = await tx.tenant.create({
          data: {
            businessName: input.businessName,
            businessType: input.businessType ?? "Brick Manufacturing",
            gstin: input.gstin ?? null,
            mobile: input.mobile,
            email: input.email?.toLowerCase() ?? null
          }
        });

        const roles = await Promise.all(
          DEFAULT_ROLES.map((name) => tx.role.create({ data: { tenantId: tenant.id, name, permissions: [] } }))
        );
        const ownerRole = roles.find((role) => role.name === "Owner");
        if (!ownerRole) throw new Error("Owner role not seeded");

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
      const hasTrial = !isEnabledFreePlan && selectedPlan.trialDays > 0;
      const trialEndsAt = hasTrial ? addUtcDays(now, selectedPlan.trialDays) : null;
      const subscription = await tx.tenantSubscription.create({
        data: {
          tenantId: tenant.id,
          planId: selectedPlan.id,
          status: isEnabledFreePlan ? "ACTIVE" : hasTrial ? "TRIAL" : "EXPIRED",
          trialStartedAt: hasTrial ? now : null,
          trialEndsAt,
          currentPeriodStart: null,
          currentPeriodEnd: null,
          graceEndsAt: null,
          cancelAtPeriodEnd: false
        }
      });

      await tx.subscriptionEvent.create({
        data: {
          tenantId: tenant.id,
          subscriptionId: subscription.id,
          eventType: isEnabledFreePlan ? "FREE_PLAN_ACTIVATED" : hasTrial ? "TRIAL_STARTED" : "PAID_PLAN_PAYMENT_REQUIRED",
          newStatus: subscription.status,
          reason: isEnabledFreePlan
            ? `Tenant registration — ${selectedPlan.code} free plan enabled by feature flag`
            : hasTrial
            ? `Tenant registration — ${selectedPlan.code} ${selectedPlan.trialDays}-day trial`
            : `Tenant registration — ${selectedPlan.code} requires payment before operational access`,
          idempotencyKey: `tenant-registration-${tenant.id}`,
          metadata: {
            planId: selectedPlan.id,
            planCode: selectedPlan.code,
            billingCycle: input.billingCycle,
            priceVersionId: selectedPrice.id,
            priceAmount: Number(selectedPrice.amount),
            currency: selectedPrice.currency,
            trialDays: selectedPlan.trialDays,
            trialStartedAt: hasTrial ? now.toISOString() : null,
            trialEndsAt: trialEndsAt?.toISOString() ?? null,
            paymentMethodRequiredToStart: !hasTrial && !isEnabledFreePlan,
            freePlanEnabled: isEnabledFreePlan
          }
        }
      });

      return { tenant, owner, onboardingStatus, subscription, plan: selectedPlan, selectedPrice };
    },
    { maxWait: 10000, timeout: 20000 }
  );
  }
}
