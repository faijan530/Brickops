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

type SelfServeRevenueRow = { amount: Prisma.Decimal | number | string | null; count: bigint | number };
type BillingHealthRow = {
  pendingCheckouts: bigint | number;
  openPlanChanges: bigint | number;
  failedWebhookEvents: bigint | number;
  activeProviderSubscriptions: bigint | number;
};
type BillingAccountAdminRow = {
  billingName: string;
  billingEmail: string | null;
  billingMobile: string;
  gstin: string | null;
  city: string | null;
  state: string | null;
  stateCode: string | null;
  postalCode: string | null;
  country: string;
  updatedAt: Date;
};
type ProviderAdminRow = {
  provider: string;
  providerSubscriptionId: string;
  providerPlanId: string | null;
  paymentMethodFamily: string | null;
  status: string;
  currentStart: Date | null;
  currentEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  priceVersionId: string;
  billingCycle: string | null;
  amount: Prisma.Decimal | null;
  currency: string | null;
};
type ChangeAdminRow = {
  id: string;
  changeType: string;
  status: string;
  requestedEffectiveAt: Date | null;
  effectiveAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  fromPlanCode: string;
  fromPlanName: string;
  toPlanCode: string;
  toPlanName: string;
};
type InvoiceAdminRow = {
  id: string;
  invoiceNumber: string;
  status: string;
  currency: string;
  totalAmount: Prisma.Decimal;
  totalTax: Prisma.Decimal;
  issuedAt: Date;
  paidAt: Date | null;
};
type PaymentAdminRow = {
  id: string;
  paymentNumber: string;
  amount: Prisma.Decimal;
  currency: string;
  paymentMethod: string | null;
  provider: string;
  providerPaymentId: string;
  status: string;
  paidAt: Date | null;
  createdAt: Date;
  receiptId: string | null;
  receiptNumber: string | null;
};
type CheckoutAdminRow = {
  id: string;
  status: string;
  billingCycle: string;
  currency: string;
  totalDue: Prisma.Decimal;
  provider: string | null;
  providerSubscriptionId: string | null;
  createdAt: Date;
  completedAt: Date | null;
  expiresAt: Date;
  planCode: string;
  planName: string;
};

export class PlatformAdminService {
  async dashboard() {
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const trialWindow = new Date(now.getTime() + 7 * DAY_MS);
    const [totalTenants, activeTenants, subscriptions, trialsExpiring, manualRevenue, activePlans, selfServeRevenueRows, billingHealthRows] = await Promise.all([
      prisma.tenant.count({ where: { deletedAt: null } }),
      prisma.tenant.count({ where: { deletedAt: null, status: "ACTIVE" } }),
      prisma.tenantSubscription.findMany({ select: { status: true, trialEndsAt: true, currentPeriodEnd: true, graceEndsAt: true, cancelAtPeriodEnd: true } }),
      prisma.tenantSubscription.count({ where: { status: "TRIAL", trialEndsAt: { gt: now, lte: trialWindow } } }),
      prisma.subscriptionPayment.aggregate({ where: { status: "CONFIRMED", paymentDate: { gte: monthStart } }, _sum: { amount: true }, _count: { _all: true } }),
      prisma.saasPlan.count({ where: { status: "ACTIVE" } }),
      prisma.$queryRaw<SelfServeRevenueRow[]>(Prisma.sql`
        SELECT COALESCE(SUM("amount"), 0) AS "amount", COUNT(*)::bigint AS "count"
        FROM billing."BillingPayment"
        WHERE "status" = 'CONFIRMED' AND COALESCE("paidAt", "createdAt") >= ${monthStart}
      `),
      prisma.$queryRaw<BillingHealthRow[]>(Prisma.sql`
        SELECT
          (SELECT COUNT(*)::bigint FROM billing."CheckoutSession" WHERE "status" IN ('CREATED','PROVIDER_PENDING','AUTHORIZATION_PENDING','CONFIRMING')) AS "pendingCheckouts",
          (SELECT COUNT(*)::bigint FROM billing."SubscriptionChangeRequest" WHERE "status" IN ('PENDING','PROVIDER_PENDING','AWAITING_AUTH','SCHEDULED')) AS "openPlanChanges",
          (SELECT COUNT(*)::bigint FROM billing."PaymentWebhookEvent" WHERE "processingStatus" = 'FAILED') AS "failedWebhookEvents",
          (SELECT COUNT(*)::bigint FROM billing."ProviderSubscription" WHERE "status" IN ('ACTIVE','AUTHENTICATED','PENDING')) AS "activeProviderSubscriptions"
      `)
    ]);

    const subscriptionCounts = subscriptions.reduce<Record<string, number>>((counts, subscription) => {
      const effective = resolveEffectiveSubscriptionStatus(subscription, now);
      counts[effective] = (counts[effective] ?? 0) + 1;
      return counts;
    }, {});
    const selfServeRevenue = Number(selfServeRevenueRows[0]?.amount ?? 0);
    const selfServePayments = Number(selfServeRevenueRows[0]?.count ?? 0);
    const manualRevenueAmount = Number(manualRevenue._sum.amount ?? 0);
    const manualPaymentCount = manualRevenue._count._all;
    const health = billingHealthRows[0] ?? { pendingCheckouts: 0, openPlanChanges: 0, failedWebhookEvents: 0, activeProviderSubscriptions: 0 };

    return {
      tenants: { total: totalTenants, active: activeTenants, inactive: totalTenants - activeTenants },
      subscriptions: subscriptionCounts,
      trialsExpiringIn7Days: trialsExpiring,
      confirmedRevenueThisMonth: manualRevenueAmount + selfServeRevenue,
      confirmedPaymentsThisMonth: manualPaymentCount + selfServePayments,
      revenueBreakdown: {
        selfServe: selfServeRevenue,
        selfServePayments,
        exceptionalManual: manualRevenueAmount,
        exceptionalManualPayments: manualPaymentCount
      },
      billingHealth: {
        pendingCheckouts: Number(health.pendingCheckouts),
        openPlanChanges: Number(health.openPlanChanges),
        failedWebhookEvents: Number(health.failedWebhookEvents),
        activeProviderSubscriptions: Number(health.activeProviderSubscriptions)
      },
      activePlans,
      generatedAt: now.toISOString()
    };
  }

  async listTenants(input: { page?: number; pageSize?: number; search?: string; status?: "ACTIVE" | "INACTIVE"; subscriptionStatus?: SubscriptionStatus; planId?: string }) {
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 25;
    const searchFilter = input.search?.trim();
    const subscriptionWhere: Prisma.TenantSubscriptionWhereInput | undefined = input.subscriptionStatus || input.planId
      ? {
          ...(input.subscriptionStatus ? effectiveStatusWhere(input.subscriptionStatus) : {}),
          ...(input.planId ? { planId: input.planId } : {})
        }
      : undefined;
    const where: Prisma.TenantWhereInput = {
      deletedAt: null,
      ...(input.status ? { status: input.status } : {}),
      ...(searchFilter
        ? {
            OR: [
              { businessName: { contains: searchFilter, mode: "insensitive" } },
              { gstin: { contains: searchFilter, mode: "insensitive" } },
              { plants: { some: { name: { contains: searchFilter, mode: "insensitive" }, deletedAt: null } } },
              {
                users: {
                  some: {
                    deletedAt: null,
                    OR: [
                      { fullName: { contains: searchFilter, mode: "insensitive" } },
                      { mobile: { contains: searchFilter, mode: "insensitive" } },
                      { email: { contains: searchFilter, mode: "insensitive" } }
                    ]
                  }
                }
              }
            ]
          }
        : {}),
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
          plants: { where: { deletedAt: null }, select: { name: true }, take: 3 },
          users: { where: { role: { name: "Owner" }, deletedAt: null }, select: { fullName: true, email: true, mobile: true }, take: 1 }
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.tenant.count({ where })
    ]);
    return {
      rows: rows.map(({ users, plants, ...row }) => ({
        ...row,
        plants: plants?.map((p) => p.name) ?? [],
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

    const [billingAccountRows, providerRows, changeRows, invoiceRows, paymentRows, checkoutRows] = await Promise.all([
      prisma.$queryRaw<BillingAccountAdminRow[]>(Prisma.sql`
        SELECT "billingName", "billingEmail", "billingMobile", "gstin", "city", "state", "stateCode", "postalCode", "country", "updatedAt"
        FROM billing."BillingAccount" WHERE "tenantId" = ${tenantId}::uuid LIMIT 1
      `),
      prisma.$queryRaw<ProviderAdminRow[]>(Prisma.sql`
        SELECT ps."provider", ps."providerSubscriptionId", ps."providerPlanId", ps."paymentMethodFamily", ps."status",
               ps."currentStart", ps."currentEnd", ps."cancelAtPeriodEnd", ps."priceVersionId",
               pv."billingCycle"::text AS "billingCycle", pv."amount", pv."currency"
        FROM billing."ProviderSubscription" ps
        LEFT JOIN billing."SaasPriceVersion" pv ON pv."id" = ps."priceVersionId"
        WHERE ps."tenantId" = ${tenantId}::uuid
        ORDER BY ps."createdAt" DESC LIMIT 5
      `),
      prisma.$queryRaw<ChangeAdminRow[]>(Prisma.sql`
        SELECT cr."id", cr."changeType", cr."status", cr."requestedEffectiveAt", cr."effectiveAt", cr."completedAt", cr."createdAt",
               fp."code" AS "fromPlanCode", fp."name" AS "fromPlanName", tp."code" AS "toPlanCode", tp."name" AS "toPlanName"
        FROM billing."SubscriptionChangeRequest" cr
        JOIN public."SaasPlan" fp ON fp."id" = cr."fromPlanId"
        JOIN public."SaasPlan" tp ON tp."id" = cr."toPlanId"
        WHERE cr."tenantId" = ${tenantId}::uuid
        ORDER BY cr."createdAt" DESC LIMIT 25
      `),
      prisma.$queryRaw<InvoiceAdminRow[]>(Prisma.sql`
        SELECT "id", "invoiceNumber", "status", "currency", "totalAmount", "totalTax", "issuedAt", "paidAt"
        FROM billing."SubscriptionInvoice" WHERE "tenantId" = ${tenantId}::uuid
        ORDER BY "issuedAt" DESC LIMIT 25
      `),
      prisma.$queryRaw<PaymentAdminRow[]>(Prisma.sql`
        SELECT p."id", p."paymentNumber", p."amount", p."currency", p."paymentMethod", p."provider", p."providerPaymentId",
               p."status", p."paidAt", p."createdAt", r."id" AS "receiptId", r."receiptNumber"
        FROM billing."BillingPayment" p
        LEFT JOIN billing."PaymentReceipt" r ON r."paymentId" = p."id"
        WHERE p."tenantId" = ${tenantId}::uuid
        ORDER BY p."createdAt" DESC LIMIT 25
      `),
      prisma.$queryRaw<CheckoutAdminRow[]>(Prisma.sql`
        SELECT c."id", c."status", c."billingCycle"::text AS "billingCycle", c."currency", c."totalDue", c."provider",
               c."providerSubscriptionId", c."createdAt", c."completedAt", c."expiresAt", p."code" AS "planCode", p."name" AS "planName"
        FROM billing."CheckoutSession" c
        JOIN public."SaasPlan" p ON p."id" = c."requestedPlanId"
        WHERE c."tenantId" = ${tenantId}::uuid
        ORDER BY c."createdAt" DESC LIMIT 10
      `)
    ]);

    return {
      ...tenant,
      subscription: tenant.subscription
        ? {
            ...tenant.subscription,
            effectiveStatus: resolveEffectiveSubscriptionStatus(tenant.subscription),
            plan: { ...tenant.subscription.plan, price: Number(tenant.subscription.plan.price) },
            payments: tenant.subscription.payments.map((payment) => ({ ...payment, amount: Number(payment.amount) }))
          }
        : null,
      billing: {
        account: billingAccountRows[0] ?? null,
        providerSubscriptions: providerRows.map((row) => ({ ...row, amount: row.amount === null ? null : Number(row.amount) })),
        planChanges: changeRows,
        invoices: invoiceRows.map((row) => ({ ...row, totalAmount: Number(row.totalAmount), totalTax: Number(row.totalTax) })),
        payments: paymentRows.map((row) => ({ ...row, amount: Number(row.amount) })),
        checkouts: checkoutRows.map((row) => ({ ...row, totalDue: Number(row.totalDue) }))
      }
    };
  }
}
