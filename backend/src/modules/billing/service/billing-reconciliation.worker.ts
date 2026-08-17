import { Prisma } from "@prisma/client";
import { logger } from "../../../core/logger";
import { prisma } from "../../../core/prisma/client";
import { getBillingProvider } from "../provider/billing-provider.factory";
import { BillingProviderReconciliationService } from "./billing-provider-reconciliation.service";

type CandidateRow = { providerSubscriptionId: string };

function positiveInt(value: string | undefined, fallback: number, max: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= max ? parsed : fallback;
}

export async function runBillingReconciliationOnce() {
  const provider = getBillingProvider();
  const batchSize = positiveInt(process.env.BILLING_RECONCILIATION_BATCH_SIZE, 50, 200);
  const rows = await prisma.$queryRaw<CandidateRow[]>(Prisma.sql`
    SELECT DISTINCT ps."providerSubscriptionId"
    FROM billing."ProviderSubscription" ps
    JOIN public."TenantSubscription" ts ON ts."id" = ps."subscriptionId" AND ts."tenantId" = ps."tenantId"
    WHERE ps."provider" = ${provider.name}
      AND ps."status" <> 'CANCELLED'
      AND (
        ps."status" IN ('PENDING','HALTED','AUTHENTICATED','CREATED')
        OR ts."status" IN ('PAST_DUE','GRACE','SUSPENDED')
        OR ts."cancelAtPeriodEnd" = true
        OR EXISTS (
          SELECT 1 FROM billing."SubscriptionChangeRequest" cr
          WHERE cr."tenantId" = ps."tenantId" AND cr."subscriptionId" = ps."subscriptionId"
            AND cr."status" IN ('PROVIDER_PENDING','SCHEDULED')
        )
        OR EXISTS (
          SELECT 1 FROM billing."CheckoutSession" cs
          WHERE cs."provider" = ps."provider" AND cs."providerSubscriptionId" = ps."providerSubscriptionId"
            AND cs."status" IN ('PROVIDER_PENDING','AUTHORIZATION_PENDING','CONFIRMING')
            AND cs."updatedAt" < CURRENT_TIMESTAMP - INTERVAL '2 minutes'
        )
        OR (ps."status" = 'ACTIVE' AND ps."updatedAt" < CURRENT_TIMESTAMP - INTERVAL '12 hours')
      )
    ORDER BY ps."providerSubscriptionId" ASC
    LIMIT ${batchSize}
  `);

  const reconciliation = new BillingProviderReconciliationService();
  let processed = 0;
  let failed = 0;
  const failures: Array<{ providerSubscriptionId: string; message: string }> = [];
  for (const row of rows) {
    try {
      await reconciliation.reconcileOne(row.providerSubscriptionId, "SCHEDULED_RECONCILIATION");
      processed += 1;
    } catch (error) {
      failed += 1;
      failures.push({ providerSubscriptionId: row.providerSubscriptionId, message: error instanceof Error ? error.message : "Unknown reconciliation error" });
      logger.warn({ provider: provider.name, providerSubscriptionId: row.providerSubscriptionId, error }, "Billing reconciliation candidate failed");
    }
  }
  if (rows.length > 0) logger.info({ provider: provider.name, candidates: rows.length, processed, failed }, "Billing reconciliation cycle completed");
  return { provider: provider.name, candidates: rows.length, processed, failed, failures };
}

export function startBillingReconciliationWorker() {
  const enabled = (process.env.BILLING_RECONCILIATION_ENABLED ?? "true").trim().toLowerCase() !== "false";
  if (!enabled) {
    logger.info({ module: "billing-reconciliation" }, "Billing reconciliation worker disabled by configuration");
    return () => undefined;
  }
  const intervalMinutes = positiveInt(process.env.BILLING_RECONCILIATION_INTERVAL_MINUTES, 5, 1440);
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try { await runBillingReconciliationOnce(); }
    catch (error) { logger.error({ error, module: "billing-reconciliation" }, "Billing reconciliation cycle failed"); }
    finally { running = false; }
  };
  const startup = setTimeout(() => { void run(); }, 15_000);
  const timer = setInterval(() => { void run(); }, intervalMinutes * 60_000);
  startup.unref?.();
  timer.unref?.();
  logger.info({ intervalMinutes }, "Billing reconciliation worker started");
  return () => { clearTimeout(startup); clearInterval(timer); };
}
