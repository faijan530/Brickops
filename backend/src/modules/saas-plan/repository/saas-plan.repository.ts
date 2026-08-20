import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

type QueryDb = Pick<typeof prisma, "$queryRaw" | "$executeRaw">;

export type SaasPriceVersionRow = {
  id: string;
  planId: string;
  version: number;
  billingCycle: "MONTHLY" | "YEARLY" | "CUSTOM";
  amount: Prisma.Decimal;
  currency: string;
  taxBehavior: string;
  validFrom: Date;
  validTo: Date | null;
  isDefault: boolean;
  provider: string | null;
  providerPlanId: string | null;
  createdAt: Date;
};

export type SaasPlanPublicFeatureRow = {
  id: string;
  planId: string;
  label: string;
  sortOrder: number;
};

export type PlanBillingUsage = {
  planId: string;
  subscriptionCount: number;
  priceVersionCount: number;
  providerMappedPriceCount: number;
  checkoutCount: number;
  providerSubscriptionCount: number;
  invoiceCount: number;
  changeRequestCount: number;
};

export class SaasPlanRepository {
  list(filters: { status?: "ACTIVE" | "INACTIVE"; isPublic?: boolean }) {
    return prisma.saasPlan.findMany({
      where: filters,
      include: { _count: { select: { subscriptions: true } } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }]
    });
  }

  findById(id: string, tx?: Prisma.TransactionClient) {
    return (tx ?? prisma).saasPlan.findUnique({ where: { id } });
  }

  findByCode(code: string, tx?: Prisma.TransactionClient) {
    return (tx ?? prisma).saasPlan.findUnique({ where: { code } });
  }

  async listPublicFeatures(db: QueryDb = prisma) {
    return db.$queryRaw<SaasPlanPublicFeatureRow[]>(Prisma.sql`
      SELECT "id", "planId", "label", "sortOrder"
      FROM billing."SaasPlanPublicFeature"
      ORDER BY "planId", "sortOrder" ASC
    `);
  }

  async publicFeaturesForPlan(planId: string, db: QueryDb = prisma) {
    const rows = await db.$queryRaw<SaasPlanPublicFeatureRow[]>(Prisma.sql`
      SELECT "id", "planId", "label", "sortOrder"
      FROM billing."SaasPlanPublicFeature"
      WHERE "planId" = ${planId}::uuid
      ORDER BY "sortOrder" ASC
    `);
    return rows.map((row) => row.label);
  }

  async replacePublicFeatures(planId: string, labels: string[], db: QueryDb) {
    await db.$executeRaw(Prisma.sql`
      DELETE FROM billing."SaasPlanPublicFeature"
      WHERE "planId" = ${planId}::uuid
    `);
    for (const [sortOrder, label] of labels.entries()) {
      const id = randomUUID();
      await db.$executeRaw(Prisma.sql`
        INSERT INTO billing."SaasPlanPublicFeature" ("id", "planId", "label", "sortOrder", "createdAt", "updatedAt")
        VALUES (${id}::uuid, ${planId}::uuid, ${label}, ${sortOrder}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `);
    }
  }

  async listPriceVersions(db: QueryDb = prisma) {
    return db.$queryRaw<SaasPriceVersionRow[]>(Prisma.sql`
      SELECT "id", "planId", "version", "billingCycle", "amount", "currency", "taxBehavior",
             "validFrom", "validTo", "isDefault", "provider", "providerPlanId", "createdAt"
      FROM billing."SaasPriceVersion"
      ORDER BY "planId", "billingCycle", "version" DESC
    `);
  }

  async listBillingUsage(db: QueryDb = prisma) {
    return db.$queryRaw<PlanBillingUsage[]>(Prisma.sql`
      SELECT
        p."id" AS "planId",
        (SELECT COUNT(*)::int FROM public."TenantSubscription" s WHERE s."planId" = p."id") AS "subscriptionCount",
        (SELECT COUNT(*)::int FROM billing."SaasPriceVersion" v WHERE v."planId" = p."id") AS "priceVersionCount",
        (SELECT COUNT(*)::int FROM billing."SaasPriceVersion" v WHERE v."planId" = p."id" AND (v."provider" IS NOT NULL OR v."providerPlanId" IS NOT NULL)) AS "providerMappedPriceCount",
        (SELECT COUNT(*)::int FROM billing."CheckoutSession" c WHERE c."requestedPlanId" = p."id") AS "checkoutCount",
        (SELECT COUNT(*)::int FROM billing."ProviderSubscription" ps JOIN billing."SaasPriceVersion" v ON v."id" = ps."priceVersionId" WHERE v."planId" = p."id") AS "providerSubscriptionCount",
        (SELECT COUNT(*)::int FROM billing."SubscriptionInvoice" i JOIN billing."SaasPriceVersion" v ON v."id" = i."priceVersionId" WHERE v."planId" = p."id") AS "invoiceCount",
        (SELECT COUNT(*)::int FROM billing."SubscriptionChangeRequest" cr WHERE cr."fromPlanId" = p."id" OR cr."toPlanId" = p."id") AS "changeRequestCount"
      FROM public."SaasPlan" p
    `);
  }

  async billingUsage(planId: string, db: QueryDb = prisma) {
    const rows = await db.$queryRaw<PlanBillingUsage[]>(Prisma.sql`
      SELECT
        ${planId}::uuid AS "planId",
        (SELECT COUNT(*)::int FROM public."TenantSubscription" s WHERE s."planId" = ${planId}::uuid) AS "subscriptionCount",
        (SELECT COUNT(*)::int FROM billing."SaasPriceVersion" v WHERE v."planId" = ${planId}::uuid) AS "priceVersionCount",
        (SELECT COUNT(*)::int FROM billing."SaasPriceVersion" v WHERE v."planId" = ${planId}::uuid AND (v."provider" IS NOT NULL OR v."providerPlanId" IS NOT NULL)) AS "providerMappedPriceCount",
        (SELECT COUNT(*)::int FROM billing."CheckoutSession" c WHERE c."requestedPlanId" = ${planId}::uuid) AS "checkoutCount",
        (SELECT COUNT(*)::int FROM billing."ProviderSubscription" ps JOIN billing."SaasPriceVersion" v ON v."id" = ps."priceVersionId" WHERE v."planId" = ${planId}::uuid) AS "providerSubscriptionCount",
        (SELECT COUNT(*)::int FROM billing."SubscriptionInvoice" i JOIN billing."SaasPriceVersion" v ON v."id" = i."priceVersionId" WHERE v."planId" = ${planId}::uuid) AS "invoiceCount",
        (SELECT COUNT(*)::int FROM billing."SubscriptionChangeRequest" cr WHERE cr."fromPlanId" = ${planId}::uuid OR cr."toPlanId" = ${planId}::uuid) AS "changeRequestCount"
    `);
    return rows[0];
  }

  async createImmediatePriceVersion(input: {
    id: string;
    planId: string;
    billingCycle: "MONTHLY" | "YEARLY" | "CUSTOM";
    amount: number;
    currency: string;
  }, db: QueryDb) {
    await db.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${`saas-price-version:${input.planId}`}, 0))`);
    const versions = await db.$queryRaw<Array<{ version: number }>>(Prisma.sql`
      SELECT COALESCE(MAX("version"), 0)::int + 1 AS "version"
      FROM billing."SaasPriceVersion"
      WHERE "planId" = ${input.planId}::uuid
    `);
    const version = versions[0]?.version ?? 1;

    await db.$executeRaw(Prisma.sql`
      UPDATE billing."SaasPriceVersion"
      SET "validTo" = CURRENT_TIMESTAMP, "isDefault" = false
      WHERE "planId" = ${input.planId}::uuid
        AND "billingCycle" = ${input.billingCycle}::public."SaasBillingCycle"
        AND "validFrom" <= CURRENT_TIMESTAMP
        AND ("validTo" IS NULL OR "validTo" > CURRENT_TIMESTAMP)
    `);

    const rows = await db.$queryRaw<SaasPriceVersionRow[]>(Prisma.sql`
      INSERT INTO billing."SaasPriceVersion" (
        "id", "planId", "version", "billingCycle", "amount", "currency", "taxBehavior",
        "validFrom", "validTo", "isDefault", "createdAt"
      ) VALUES (
        ${input.id}::uuid, ${input.planId}::uuid, ${version}, ${input.billingCycle}::public."SaasBillingCycle",
        ${input.amount}, ${input.currency}, 'EXCLUSIVE', CURRENT_TIMESTAMP, NULL, true, CURRENT_TIMESTAMP
      )
      RETURNING "id", "planId", "version", "billingCycle", "amount", "currency", "taxBehavior",
                "validFrom", "validTo", "isDefault", "provider", "providerPlanId", "createdAt"
    `);
    return rows[0];
  }

  deleteLocalPriceVersions(planId: string, db: QueryDb) {
    return db.$executeRaw(Prisma.sql`
      DELETE FROM billing."SaasPriceVersion"
      WHERE "planId" = ${planId}::uuid
    `);
  }
}
