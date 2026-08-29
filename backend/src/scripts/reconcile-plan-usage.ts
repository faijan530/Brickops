import { Prisma } from "@prisma/client";
import { prisma } from "../core/prisma/client";

type QuotaCode = "SALES_ENTRIES" | "PRODUCTION_ENTRIES";
type ExpectedSource = {
  tenantId: string;
  quotaCode: QuotaCode;
  sourceId: string;
  sourceType: "SALE" | "MATERIAL_SALE" | "PRODUCTION";
  occurredAt: Date;
};
type MeteredSource = {
  tenantId: string;
  quotaCode: QuotaCode;
  sourceId: string | null;
  sourceType: string;
  idempotencyKey: string;
  occurredAt: Date;
};

type Args = { tenantId?: string; month?: string; repair: boolean };

function parseArgs(argv: string[]): Args {
  const args: Args = { repair: false };
  for (const token of argv) {
    if (token === "--repair") args.repair = true;
    else if (token.startsWith("--tenant=")) args.tenantId = token.slice("--tenant=".length).trim();
    else if (token.startsWith("--month=")) args.month = token.slice("--month=".length).trim();
    else if (token === "--help" || token === "-h") {
      console.log("Usage: npm run plan-usage:reconcile -- [--tenant=<uuid>] [--month=YYYY-MM] [--repair]");
      console.log("Dry-run is the default. --repair only inserts missing immutable meter rows; it never deletes rows or enables quota blocking.");
      process.exit(0);
    } else if (token.startsWith("--")) {
      throw new Error(`Unknown option: ${token}`);
    }
  }
  if (args.tenantId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(args.tenantId)) {
    throw new Error("--tenant must be a UUID");
  }
  if (args.month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(args.month)) throw new Error("--month must use YYYY-MM");
  return args;
}

async function resolvePeriod(month?: string) {
  const anchor = month ? new Date(`${month}-15T12:00:00+05:30`) : new Date();
  if (Number.isNaN(anchor.getTime())) throw new Error("Invalid month");
  const rows = await prisma.$queryRaw<Array<{ periodStart: Date; periodEnd: Date }>>(Prisma.sql`
    SELECT p."periodStart", p."periodEnd"
    FROM public."brickops_current_quota_period"('CALENDAR_MONTH', ${anchor}) p
  `);
  if (!rows[0]) throw new Error("Unable to resolve quota period");
  return rows[0];
}

async function expectedSources(periodStart: Date, periodEnd: Date, tenantId?: string) {
  const tenantFilterSale = tenantId ? Prisma.sql`AND s."tenantId" = ${tenantId}::uuid` : Prisma.empty;
  const tenantFilterProduction = tenantId ? Prisma.sql`AND pr."tenantId" = ${tenantId}::uuid` : Prisma.empty;
  const sales = await prisma.$queryRaw<ExpectedSource[]>(Prisma.sql`
    SELECT
      s."tenantId",
      'SALES_ENTRIES'::text AS "quotaCode",
      s."id" AS "sourceId",
      CASE WHEN EXISTS (
        SELECT 1 FROM public."SaleMaterialItem" mi WHERE mi."saleId" = s."id"
      ) THEN 'MATERIAL_SALE' ELSE 'SALE' END AS "sourceType",
      s."createdAt" AS "occurredAt"
    FROM public."Sale" s
    JOIN public."TenantSubscription" ts ON ts."tenantId" = s."tenantId"
    JOIN public."SaasPlanQuota" q ON q."planId" = ts."planId" AND q."quotaCode" = 'SALES_ENTRIES' AND q."measurementType" = 'PERIOD_COUNT'
    WHERE s."createdAt" >= ${periodStart}
      AND s."createdAt" < ${periodEnd}
      ${tenantFilterSale}
    ORDER BY s."tenantId", s."createdAt", s."id"
  `);
  const productions = await prisma.$queryRaw<ExpectedSource[]>(Prisma.sql`
    SELECT
      pr."tenantId",
      'PRODUCTION_ENTRIES'::text AS "quotaCode",
      pr."id" AS "sourceId",
      'PRODUCTION'::text AS "sourceType",
      pr."createdAt" AS "occurredAt"
    FROM public."Production" pr
    JOIN public."TenantSubscription" ts ON ts."tenantId" = pr."tenantId"
    JOIN public."SaasPlanQuota" q ON q."planId" = ts."planId" AND q."quotaCode" = 'PRODUCTION_ENTRIES' AND q."measurementType" = 'PERIOD_COUNT'
    WHERE pr."createdAt" >= ${periodStart}
      AND pr."createdAt" < ${periodEnd}
      ${tenantFilterProduction}
    ORDER BY pr."tenantId", pr."createdAt", pr."id"
  `);
  return [...sales, ...productions];
}

async function meteredSources(periodStart: Date, periodEnd: Date, tenantId?: string) {
  const tenantFilter = tenantId ? Prisma.sql`AND c."tenantId" = ${tenantId}::uuid` : Prisma.empty;
  return prisma.$queryRaw<MeteredSource[]>(Prisma.sql`
    SELECT c."tenantId", c."quotaCode", c."sourceId", c."sourceType", c."idempotencyKey", c."occurredAt"
    FROM public."TenantQuotaConsumption" c
    WHERE c."quotaCode" IN ('SALES_ENTRIES', 'PRODUCTION_ENTRIES')
      AND c."periodStart" = ${periodStart}
      AND c."periodEnd" = ${periodEnd}
      ${tenantFilter}
    ORDER BY c."tenantId", c."quotaCode", c."occurredAt", c."id"
  `);
}

const key = (row: Pick<ExpectedSource, "tenantId" | "quotaCode" | "sourceId">) => `${row.tenantId}:${row.quotaCode}:${row.sourceId}`;

async function repairMissing(rows: ExpectedSource[], periodStart: Date, periodEnd: Date) {
  let inserted = 0;
  for (const row of rows) {
    const idempotencyKey = `reconcile:${row.sourceType.toLowerCase()}:${row.sourceId}`;
    const result = await prisma.$executeRaw(Prisma.sql`
      INSERT INTO public."TenantQuotaConsumption" (
        "id", "tenantId", "quotaCode", "periodStart", "periodEnd", "units", "sourceType", "sourceId", "idempotencyKey", "occurredAt"
      )
      SELECT
        md5(${row.tenantId} || ':' || ${row.quotaCode} || ':' || ${idempotencyKey})::uuid,
        ${row.tenantId}::uuid, ${row.quotaCode}, ${periodStart}, ${periodEnd}, 1,
        ${row.sourceType}, ${row.sourceId}::uuid, ${idempotencyKey}, ${row.occurredAt}
      WHERE NOT EXISTS (
        SELECT 1 FROM public."TenantQuotaConsumption" existing
        WHERE existing."tenantId" = ${row.tenantId}::uuid
          AND existing."quotaCode" = ${row.quotaCode}
          AND existing."sourceId" = ${row.sourceId}::uuid
      )
      ON CONFLICT ("tenantId", "quotaCode", "idempotencyKey") DO NOTHING
    `);
    inserted += result;
  }
  return inserted;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const period = await resolvePeriod(args.month);
  const [expected, meteredBefore] = await Promise.all([
    expectedSources(period.periodStart, period.periodEnd, args.tenantId),
    meteredSources(period.periodStart, period.periodEnd, args.tenantId)
  ]);

  const expectedKeys = new Set(expected.map(key));
  const meteredKeys = new Set(meteredBefore.filter((row) => row.sourceId).map((row) => key(row as ExpectedSource)));
  const missing = expected.filter((row) => !meteredKeys.has(key(row)));
  const extra = meteredBefore.filter((row) => row.sourceId === null || !expectedKeys.has(key(row as ExpectedSource)));
  const duplicateGroups = new Map<string, number>();
  for (const row of meteredBefore) {
    if (!row.sourceId) continue;
    const k = key(row as ExpectedSource);
    duplicateGroups.set(k, (duplicateGroups.get(k) ?? 0) + 1);
  }
  const duplicateSources = Array.from(duplicateGroups.entries()).filter(([, count]) => count > 1).map(([source, count]) => ({ source, count }));

  const inserted = args.repair ? await repairMissing(missing, period.periodStart, period.periodEnd) : 0;
  const meteredAfter = args.repair ? await meteredSources(period.periodStart, period.periodEnd, args.tenantId) : meteredBefore;
  const afterKeys = new Set(meteredAfter.filter((row) => row.sourceId).map((row) => key(row as ExpectedSource)));
  const unresolvedMissing = expected.filter((row) => !afterKeys.has(key(row)));

  const result = {
    mode: args.repair ? "REPAIR" : "DRY_RUN",
    tenantId: args.tenantId ?? null,
    periodStart: period.periodStart.toISOString(),
    periodEnd: period.periodEnd.toISOString(),
    expectedSourceCount: expected.length,
    meteredRowCountBefore: meteredBefore.length,
    missingBefore: missing.length,
    extraOrOrphanRows: extra.length,
    duplicateSourceGroups: duplicateSources.length,
    inserted,
    unresolvedMissingAfter: unresolvedMissing.length,
    hardEnforcementChanged: false,
    samples: {
      missing: missing.slice(0, 20).map((row) => ({ tenantId: row.tenantId, quotaCode: row.quotaCode, sourceType: row.sourceType, sourceId: row.sourceId })),
      extra: extra.slice(0, 20).map((row) => ({ tenantId: row.tenantId, quotaCode: row.quotaCode, sourceType: row.sourceType, sourceId: row.sourceId, idempotencyKey: row.idempotencyKey })),
      duplicateSources: duplicateSources.slice(0, 20)
    }
  };
  console.log(JSON.stringify(result, null, 2));
  if (unresolvedMissing.length > 0 || extra.length > 0 || duplicateSources.length > 0) process.exitCode = 2;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack ?? error.message : error);
  process.exitCode = 1;
}).finally(async () => prisma.$disconnect());
