import { Prisma, type SubscriptionStatus } from "@prisma/client";
import { config } from "../../../core/config";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { resolveEffectiveSubscriptionStatus } from "../../../core/subscription/subscription-access.service";

const DAY_MS = 24 * 60 * 60 * 1000;

function effectiveStatusWhere(status: SubscriptionStatus, now = new Date()): Prisma.TenantSubscriptionWhereInput {
  const graceThreshold = new Date(now.getTime() - config.SUBSCRIPTION_GRACE_DAYS * DAY_MS);
  if (status === "SUSPENDED" || status === "EXPIRED" || status === "CANCELLED") {
    const direct: Prisma.TenantSubscriptionWhereInput = { status };
    if (status === "SUSPENDED") return direct;
    if (status === "CANCELLED") {
      return {
        OR: [
          direct,
          { cancelAtPeriodEnd: true, currentPeriodEnd: { lt: now }, status: { notIn: ["SUSPENDED", "EXPIRED", "CANCELLED"] } }
        ]
      };
    }
    return {
      OR: [
        direct,
        { status: "TRIAL", trialEndsAt: { lt: now } },
        {
          status: { in: ["ACTIVE", "PAST_DUE", "GRACE"] },
          cancelAtPeriodEnd: false,
          currentPeriodEnd: { lt: now },
          OR: [
            { graceEndsAt: { lt: now } },
            { graceEndsAt: null, currentPeriodEnd: { lt: graceThreshold } }
          ]
        }
      ]
    };
  }

  if (status === "TRIAL") {
    return { status: "TRIAL", OR: [{ trialEndsAt: null }, { trialEndsAt: { gte: now } }] };
  }

  if (status === "GRACE") {
    return {
      status: { in: ["ACTIVE", "PAST_DUE", "GRACE"] },
      cancelAtPeriodEnd: false,
      currentPeriodEnd: { lt: now },
      OR: [
        { graceEndsAt: { gte: now } },
        { graceEndsAt: null, currentPeriodEnd: { gte: graceThreshold } }
      ]
    };
  }

  return {
    status,
    OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gte: now } }]
  };
}

export class PlatformAdminService {
  async dashboard() {
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const trialWindow = new Date(now.getTime() + 7 * DAY_MS);
    const [totalTenants, activeTenants, subscriptions, trialsExpiring, revenue, activePlans] = await Promise.all([
      prisma.tenant.count({ where: { deletedAt: null } }),
      prisma.tenant.count({ where: { deletedAt: null, status: "ACTIVE" } }),
      prisma.tenantSubscription.findMany({ select: { status: true, trialEndsAt: true, currentPeriodEnd: true, graceEndsAt: true, cancelAtPeriodEnd: true } }),
      prisma.tenantSubscription.count({ where: { status: "TRIAL", trialEndsAt: { gt: now, lte: trialWindow } } }),
      prisma.subscriptionPayment.aggregate({ where: { status: "CONFIRMED", paymentDate: { gte: monthStart } }, _sum: { amount: true }, _count: { _all: true } }),
      prisma.saasPlan.count({ where: { status: "ACTIVE" } })
    ]);
    const subscriptionCounts = subscriptions.reduce<Record<string, number>>((counts, subscription) => {
      const effective = resolveEffectiveSubscriptionStatus(subscription, now);
      counts[effective] = (counts[effective] ?? 0) + 1;
      return counts;
    }, {});
    return {
      tenants: { total: totalTenants, active: activeTenants, inactive: totalTenants - activeTenants },
      subscriptions: subscriptionCounts,
      trialsExpiringIn7Days: trialsExpiring,
      confirmedRevenueThisMonth: Number(revenue._sum.amount ?? 0),
      confirmedPaymentsThisMonth: revenue._count._all,
      activePlans,
      generatedAt: now.toISOString()
    };
  }

  async listTenants(input: { page?: number; pageSize?: number; search?: string; status?: "ACTIVE" | "INACTIVE"; subscriptionStatus?: SubscriptionStatus; planId?: string }) {
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 25;
    const subscriptionWhere: Prisma.TenantSubscriptionWhereInput | undefined = input.subscriptionStatus || input.planId
      ? {
          ...(input.subscriptionStatus ? effectiveStatusWhere(input.subscriptionStatus) : {}),
          ...(input.planId ? { planId: input.planId } : {})
        }
      : undefined;
    const where: Prisma.TenantWhereInput = {
      deletedAt: null,
      ...(input.status ? { status: input.status } : {}),
      ...(input.search ? { businessName: { contains: input.search, mode: "insensitive" } } : {}),
      ...(subscriptionWhere ? { subscription: { is: subscriptionWhere } } : {})
    };
    const [rows, total] = await Promise.all([
      prisma.tenant.findMany({
        where,
        select: {
          id: true,
          businessName: true,
          businessType: true,
          gstin: true,
          status: true,
          createdAt: true,
          subscription: {
            select: {
              status: true,
              trialEndsAt: true,
              currentPeriodEnd: true,
              graceEndsAt: true,
              cancelAtPeriodEnd: true,
              plan: { select: { id: true, code: true, name: true } }
            }
          },
          _count: { select: { plants: true, users: true } },
          users: { where: { role: { name: "Owner" }, deletedAt: null }, select: { fullName: true, email: true, mobile: true }, take: 1 }
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.tenant.count({ where })
    ]);
    return {
      rows: rows.map(({ users, ...row }) => ({
        ...row,
        owner: users[0] ?? null,
        subscription: row.subscription
          ? { ...row.subscription, effectiveStatus: resolveEffectiveSubscriptionStatus(row.subscription) }
          : null
      })),
      total,
      page,
      pageSize
    };
  }

  async tenantDetail(tenantId: string) {
    const tenant = await prisma.tenant.findFirst({
      where: { id: tenantId, deletedAt: null },
      select: {
        id: true,
        businessName: true,
        businessType: true,
        gstin: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        onboardingStatus: true,
        users: { where: { role: { name: "Owner" }, deletedAt: null }, select: { id: true, fullName: true, email: true, mobile: true, status: true }, take: 5 },
        plants: { where: { deletedAt: null }, select: { id: true, name: true, state: true, district: true, status: true, createdAt: true }, orderBy: { createdAt: "asc" } },
        subscription: { include: { plan: true, events: { orderBy: { createdAt: "desc" }, take: 25 }, payments: { orderBy: { paymentDate: "desc" }, take: 25 } } },
        _count: { select: { users: true, plants: true } }
      }
    });
    if (!tenant) throw new AppError("Tenant not found", 404, "PLATFORM_TENANT_NOT_FOUND");
    return {
      ...tenant,
      subscription: tenant.subscription
        ? {
            ...tenant.subscription,
            effectiveStatus: resolveEffectiveSubscriptionStatus(tenant.subscription),
            plan: { ...tenant.subscription.plan, price: Number(tenant.subscription.plan.price) },
            payments: tenant.subscription.payments.map((payment) => ({ ...payment, amount: Number(payment.amount) }))
          }
        : null
    };
  }
}
