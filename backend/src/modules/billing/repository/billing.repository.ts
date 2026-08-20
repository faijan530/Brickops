import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

export type PublicPlanPriceRow = {
  planId: string;
  code: string;
  name: string;
  maxPlants: number | null;
  maxUsers: number | null;
  features: Prisma.JsonValue;
  sortOrder: number;
  priceVersionId: string | null;
  version: number | null;
  billingCycle: "MONTHLY" | "YEARLY" | "CUSTOM" | null;
  amount: Prisma.Decimal | null;
  currency: string | null;
  taxBehavior: string | null;
};

export type PriceVersionRow = {
  id: string;
  planId: string;
  planCode: string;
  planName: string;
  billingCycle: "MONTHLY" | "YEARLY" | "CUSTOM";
  amount: Prisma.Decimal;
  currency: string;
  taxBehavior: string;
  provider: string | null;
  providerPlanId: string | null;
  maxPlants: number | null;
  maxUsers: number | null;
  features: Prisma.JsonValue;
};

export type BillingAccountRow = {
  id: string;
  tenantId: string;
  billingName: string;
  billingEmail: string | null;
  billingMobile: string;
  gstin: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  stateCode: string | null;
  postalCode: string | null;
  country: string;
  createdAt: Date;
  updatedAt: Date;
};

export type CheckoutRow = {
  id: string;
  tenantId: string;
  subscriptionId: string;
  requestedPlanId: string;
  priceVersionId: string;
  billingCycle: "MONTHLY" | "YEARLY" | "CUSTOM";
  currency: string;
  subtotal: Prisma.Decimal;
  discountAmount: Prisma.Decimal;
  taxableAmount: Prisma.Decimal;
  taxAmount: Prisma.Decimal;
  totalDue: Prisma.Decimal;
  status: string;
  provider: string | null;
  providerSubscriptionId: string | null;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  idempotencyKey: string;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
  completedAt: Date | null;
};

type QueryDb = Pick<typeof prisma, "$queryRaw" | "$executeRaw">;

export class BillingRepository {
  listPublicPlans() {
    return prisma.$queryRaw<PublicPlanPriceRow[]>(Prisma.sql`
      SELECT p."id" AS "planId", p."code", p."name", p."maxPlants", p."maxUsers",
             COALESCE(
               (SELECT jsonb_agg(f."label" ORDER BY f."sortOrder" ASC)
                FROM billing."SaasPlanPublicFeature" f
                WHERE f."planId" = p."id"),
               '[]'::jsonb
             ) AS "features",
             p."sortOrder",
             v."id" AS "priceVersionId", v."version", v."billingCycle", v."amount", v."currency", v."taxBehavior"
      FROM public."SaasPlan" p
      LEFT JOIN billing."SaasPriceVersion" v
        ON v."planId" = p."id"
       AND v."validFrom" <= CURRENT_TIMESTAMP
       AND (v."validTo" IS NULL OR v."validTo" > CURRENT_TIMESTAMP)
      WHERE p."status" = 'ACTIVE'::public."EntityStatus"
        AND p."isPublic" = true
        AND p."code" <> 'LEGACY'
      ORDER BY p."sortOrder" ASC, p."name" ASC, v."billingCycle" ASC, v."version" DESC
    `);
  }

  async findPrice(planCode: string, billingCycle: "MONTHLY" | "YEARLY") {
    const rows = await prisma.$queryRaw<PriceVersionRow[]>(Prisma.sql`
      SELECT v."id", v."planId", p."code" AS "planCode", p."name" AS "planName", v."billingCycle",
             v."amount", v."currency", v."taxBehavior", v."provider", v."providerPlanId",
             p."maxPlants", p."maxUsers", p."features"
      FROM billing."SaasPriceVersion" v
      JOIN public."SaasPlan" p ON p."id" = v."planId"
      WHERE p."code" = ${planCode}
        AND p."status" = 'ACTIVE'::public."EntityStatus"
        AND p."isPublic" = true
        AND v."billingCycle" = ${billingCycle}::public."SaasBillingCycle"
        AND v."validFrom" <= CURRENT_TIMESTAMP
        AND (v."validTo" IS NULL OR v."validTo" > CURRENT_TIMESTAMP)
      ORDER BY v."isDefault" DESC, v."version" DESC
      LIMIT 1
    `);
    return rows[0] ?? null;
  }

  async findPriceById(priceVersionId: string, db: QueryDb = prisma) {
    const rows = await db.$queryRaw<PriceVersionRow[]>(Prisma.sql`
      SELECT v."id", v."planId", p."code" AS "planCode", p."name" AS "planName", v."billingCycle",
             v."amount", v."currency", v."taxBehavior", v."provider", v."providerPlanId",
             p."maxPlants", p."maxUsers", p."features"
      FROM billing."SaasPriceVersion" v
      JOIN public."SaasPlan" p ON p."id" = v."planId"
      WHERE v."id" = ${priceVersionId}::uuid
      LIMIT 1
    `);
    return rows[0] ?? null;
  }

  async getBillingAccount(tenantId: string, db: QueryDb = prisma) {
    const rows = await db.$queryRaw<BillingAccountRow[]>(Prisma.sql`
      SELECT * FROM billing."BillingAccount" WHERE "tenantId" = ${tenantId}::uuid LIMIT 1
    `);
    return rows[0] ?? null;
  }

  async upsertBillingAccount(input: {
    id: string;
    tenantId: string;
    billingName: string;
    billingEmail?: string | null;
    billingMobile: string;
    gstin?: string | null;
    addressLine1?: string | null;
    addressLine2?: string | null;
    city?: string | null;
    state?: string | null;
    stateCode?: string | null;
    postalCode?: string | null;
  }) {
    const rows = await prisma.$queryRaw<BillingAccountRow[]>(Prisma.sql`
      INSERT INTO billing."BillingAccount" (
        "id", "tenantId", "billingName", "billingEmail", "billingMobile", "gstin", "addressLine1", "addressLine2",
        "city", "state", "stateCode", "postalCode", "country", "createdAt", "updatedAt"
      ) VALUES (
        ${input.id}::uuid, ${input.tenantId}::uuid, ${input.billingName}, ${input.billingEmail ?? null}, ${input.billingMobile},
        ${input.gstin ?? null}, ${input.addressLine1 ?? null}, ${input.addressLine2 ?? null}, ${input.city ?? null}, ${input.state ?? null},
        ${input.stateCode ?? null}, ${input.postalCode ?? null}, 'IN', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
      ON CONFLICT ("tenantId") DO UPDATE SET
        "billingName" = EXCLUDED."billingName",
        "billingEmail" = EXCLUDED."billingEmail",
        "billingMobile" = EXCLUDED."billingMobile",
        "gstin" = EXCLUDED."gstin",
        "addressLine1" = EXCLUDED."addressLine1",
        "addressLine2" = EXCLUDED."addressLine2",
        "city" = EXCLUDED."city",
        "state" = EXCLUDED."state",
        "stateCode" = EXCLUDED."stateCode",
        "postalCode" = EXCLUDED."postalCode",
        "updatedAt" = CURRENT_TIMESTAMP
      RETURNING *
    `);
    return rows[0];
  }

  async createCheckout(input: {
    id: string;
    tenantId: string;
    subscriptionId: string;
    requestedPlanId: string;
    priceVersionId: string;
    billingCycle: "MONTHLY" | "YEARLY";
    currency: string;
    subtotal: number;
    discountAmount: number;
    taxableAmount: number;
    taxAmount: number;
    totalDue: number;
    idempotencyKey: string;
    expiresAt: Date;
  }) {
    const rows = await prisma.$queryRaw<CheckoutRow[]>(Prisma.sql`
      INSERT INTO billing."CheckoutSession" (
        "id", "tenantId", "subscriptionId", "requestedPlanId", "priceVersionId", "billingCycle", "currency",
        "subtotal", "discountAmount", "taxableAmount", "taxAmount", "totalDue", "status", "idempotencyKey", "expiresAt",
        "createdAt", "updatedAt"
      ) VALUES (
        ${input.id}::uuid, ${input.tenantId}::uuid, ${input.subscriptionId}::uuid, ${input.requestedPlanId}::uuid,
        ${input.priceVersionId}::uuid, ${input.billingCycle}::public."SaasBillingCycle", ${input.currency}, ${input.subtotal},
        ${input.discountAmount}, ${input.taxableAmount}, ${input.taxAmount}, ${input.totalDue}, 'CREATED', ${input.idempotencyKey},
        ${input.expiresAt}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
      ON CONFLICT ("tenantId", "idempotencyKey") DO UPDATE SET "updatedAt" = billing."CheckoutSession"."updatedAt"
      RETURNING *
    `);
    return rows[0];
  }

  async getCheckout(tenantId: string, checkoutId: string, db: QueryDb = prisma) {
    const rows = await db.$queryRaw<CheckoutRow[]>(Prisma.sql`
      SELECT * FROM billing."CheckoutSession"
      WHERE "id" = ${checkoutId}::uuid AND "tenantId" = ${tenantId}::uuid
      LIMIT 1
    `);
    return rows[0] ?? null;
  }

  async setCheckoutProvider(input: {
    tenantId: string;
    checkoutId: string;
    provider: string;
    providerSubscriptionId: string;
    providerPlanId: string;
  }) {
    await prisma.$executeRaw(Prisma.sql`
      UPDATE billing."CheckoutSession"
      SET "provider" = ${input.provider}, "providerSubscriptionId" = ${input.providerSubscriptionId},
          "status" = 'AUTHORIZATION_PENDING', "updatedAt" = CURRENT_TIMESTAMP
      WHERE "id" = ${input.checkoutId}::uuid AND "tenantId" = ${input.tenantId}::uuid AND "status" IN ('CREATED','PROVIDER_PENDING')
    `);
    await prisma.$executeRaw(Prisma.sql`
      UPDATE billing."SaasPriceVersion"
      SET "provider" = COALESCE("provider", ${input.provider}), "providerPlanId" = COALESCE("providerPlanId", ${input.providerPlanId})
      WHERE "id" = (SELECT "priceVersionId" FROM billing."CheckoutSession" WHERE "id" = ${input.checkoutId}::uuid)
    `);
  }

  async setCheckoutStatus(tenantId: string, checkoutId: string, status: string, providerPaymentId?: string | null) {
    await prisma.$executeRaw(Prisma.sql`
      UPDATE billing."CheckoutSession"
      SET "status" = ${status},
          "providerPaymentId" = COALESCE(${providerPaymentId ?? null}, "providerPaymentId"),
          "updatedAt" = CURRENT_TIMESTAMP,
          "completedAt" = CASE WHEN ${status} = 'COMPLETED' THEN CURRENT_TIMESTAMP ELSE "completedAt" END
      WHERE "id" = ${checkoutId}::uuid AND "tenantId" = ${tenantId}::uuid
    `);
  }

  async nextCounter(financialYear: string, counterType: "INVOICE" | "PAYMENT" | "RECEIPT", db: QueryDb) {
    const rows = await db.$queryRaw<Array<{ lastSequence: number }>>(Prisma.sql`
      INSERT INTO billing."BillingCounter" ("financialYear", "counterType", "lastSequence", "updatedAt")
      VALUES (${financialYear}, ${counterType}, 1, CURRENT_TIMESTAMP)
      ON CONFLICT ("financialYear", "counterType") DO UPDATE
      SET "lastSequence" = billing."BillingCounter"."lastSequence" + 1, "updatedAt" = CURRENT_TIMESTAMP
      RETURNING "lastSequence"
    `);
    return rows[0].lastSequence;
  }

  listInvoices(tenantId: string) {
    return prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
      SELECT "id", "invoiceNumber", "financialYear", "checkoutSessionId", "status", "currency", "subtotal", "discountAmount", "taxableAmount",
             "cgstAmount", "sgstAmount", "igstAmount", "totalTax", "totalAmount", "periodStart", "periodEnd", "issuedAt", "paidAt"
      FROM billing."SubscriptionInvoice"
      WHERE "tenantId" = ${tenantId}::uuid
      ORDER BY "issuedAt" DESC
      LIMIT 200
    `);
  }

  async getInvoice(tenantId: string, invoiceId: string) {
    const rows = await prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
      SELECT * FROM billing."SubscriptionInvoice"
      WHERE "tenantId" = ${tenantId}::uuid AND "id" = ${invoiceId}::uuid LIMIT 1
    `);
    return rows[0] ?? null;
  }

  listPayments(tenantId: string) {
    return prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
      SELECT p."id", p."paymentNumber", p."invoiceId", p."checkoutSessionId", p."amount", p."currency", p."paymentMethod", p."provider",
             p."providerPaymentId", p."status", p."paidAt", p."createdAt", r."id" AS "receiptId", r."receiptNumber"
      FROM billing."BillingPayment" p
      LEFT JOIN billing."PaymentReceipt" r ON r."paymentId" = p."id"
      WHERE p."tenantId" = ${tenantId}::uuid
      ORDER BY p."createdAt" DESC
      LIMIT 200
    `);
  }

  async getReceipt(tenantId: string, receiptId: string) {
    const rows = await prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
      SELECT * FROM billing."PaymentReceipt"
      WHERE "tenantId" = ${tenantId}::uuid AND "id" = ${receiptId}::uuid LIMIT 1
    `);
    return rows[0] ?? null;
  }
}
