import { Prisma, type SubscriptionStatus } from "@prisma/client";
import { logger } from "../../../core/logger";
import { prisma } from "../../../core/prisma/client";
import { getBillingProvider } from "../provider/billing-provider.factory";
import { BillingProviderReconciliationService } from "./billing-provider-reconciliation.service";

type CandidateRow = { providerSubscriptionId: string };
type TrialCandidateRow = { id: string; tenantId: string };
type FailureContextRow = { tenantId: string; subscriptionId: string; subscriptionStatus: SubscriptionStatus };

function positiveInt(value: string | undefined, fallback: number, max: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= max ? parsed : fallback;
}

async function expireEndedTrials() {
  const batchSize = positiveInt(process.env.SUBSCRIPTION_TRIAL_EXPIRY_BATCH_SIZE, 100, 500);
  const candidates = await prisma.$queryRaw<TrialCandidateRow[]>(Prisma.sql`
    SELECT "id", "tenantId"
    FROM public."TenantSubscription"
    WHERE "status" = 'TRIAL'::public."SubscriptionStatus"
      AND "trialEndsAt" IS NOT NULL
      AND "trialEndsAt" <= CURRENT_TIMESTAMP
    ORDER BY "trialEndsAt" ASC
    LIMIT ${batchSize}
  `);

  let expired = 0;
  let failed = 0;
  for (const candidate of candidates) {
    try {
      await prisma.$transaction(async (tx) => {
        const changed = await tx.tenantSubscription.updateMany({
          where: { id: candidate.id, tenantId: candidate.tenantId, status: "TRIAL", trialEndsAt: { lte: new Date() } },
          data: { status: "EXPIRED" }
        });
        if (changed.count === 0) return;
        await tx.subscriptionEvent.upsert({
          where: { tenantId_idempotencyKey: { tenantId: candidate.tenantId, idempotencyKey: `trial-expired-${candidate.id}` } },
          create: {
            tenantId: candidate.tenantId,
            subscriptionId: candidate.id,
            eventType: "TRIAL_EXPIRED",
            previousStatus: "TRIAL",
            newStatus: "EXPIRED",
            reason: "Configured paid-plan trial period ended without paid activation",
            idempotencyKey: `trial-expired-${candidate.id}`
          },
          update: {}
        });
      });
      expired += 1;
    } catch (error) {
      failed += 1;
      logger.warn({ tenantId: candidate.tenantId, subscriptionId: candidate.id, error }, "Unable to persist trial expiry; request-time access remains fail-closed");
    }
  }
  if (candidates.length > 0) logger.info({ candidates: candidates.length, expired, failed }, "Trial-expiry reconciliation cycle completed");
  return { candidates: candidates.length, expired, failed };
}

async function recordReconciliationFailure(provider: string, providerSubscriptionId: string, error: unknown) {
  try {
    const rows = await prisma.$queryRaw<FailureContextRow[]>(Prisma.sql`
      SELECT ps."tenantId", ps."subscriptionId", ts."status" AS "subscriptionStatus"
      FROM billing."ProviderSubscription" ps JOIN public."TenantSubscription" ts ON ts."id" = ps."subscriptionId"
      WHERE ps."provider" = ${provider} AND ps."providerSubscriptionId" = ${providerSubscriptionId} LIMIT 1
    `);
    const row = rows[0]; if (!row) return;
    const observedAt = new Date(); const hourlyBucket = observedAt.toISOString().slice(0, 13);
    const key = `provider-reconcile-failed-${provider}-${providerSubscriptionId}-${hourlyBucket}`.slice(0, 120);
    const message = error instanceof Error ? error.message.slice(0, 500) : "Unknown provider reconciliation failure";
    await prisma.$transaction(async (tx) => {
      await tx.subscriptionEvent.upsert({
        where: { tenantId_idempotencyKey: { tenantId: row.tenantId, idempotencyKey: key } },
        create: { tenantId: row.tenantId, subscriptionId: row.subscriptionId, eventType: "PROVIDER_RECONCILIATION_FAILED", previousStatus: row.subscriptionStatus, newStatus: row.subscriptionStatus, reason: "Scheduled payment-provider reconciliation failed and requires retry/inspection", idempotencyKey: key, metadata: { provider, providerSubscriptionId, message, observedAt: observedAt.toISOString() } },
        update: { metadata: { provider, providerSubscriptionId, message, observedAt: observedAt.toISOString() } }
      });
      await tx.$executeRaw(Prisma.sql`
        UPDATE billing."ProviderSubscription" SET "metadata" = COALESCE("metadata", '{}'::jsonb) || CAST(${JSON.stringify({ lastReconciliationError: message, lastReconciliationFailedAt: observedAt.toISOString() })} AS jsonb)
        WHERE "provider" = ${provider} AND "providerSubscriptionId" = ${providerSubscriptionId}
      `);
    });
  } catch (recordError) { logger.error({ provider, providerSubscriptionId, error: recordError }, "Unable to persist billing reconciliation failure"); }
}

export async function runBillingReconciliationOnce() {
  const trialExpiry = await expireEndedTrials();
  const provider = getBillingProvider();
  const batchSize = positiveInt(process.env.BILLING_RECONCILIATION_BATCH_SIZE, 50, 200);
  const rows = await prisma.$queryRaw<CandidateRow[]>(Prisma.sql`
    SELECT DISTINCT ps."providerSubscriptionId"
    FROM billing."ProviderSubscription" ps
    JOIN public."TenantSubscription" ts ON ts."id" = ps."subscriptionId" AND ts."tenantId" = ps."tenantId"
    WHERE ps."provider" = ${provider.name} AND ps."status" <> 'CANCELLED' AND (
      ps."status" IN ('PENDING','HALTED','AUTHENTICATED','CREATED') OR ts."status" IN ('PAST_DUE','GRACE','SUSPENDED') OR ts."cancelAtPeriodEnd" = true
      OR EXISTS (SELECT 1 FROM billing."SubscriptionChangeRequest" cr WHERE cr."tenantId" = ps."tenantId" AND cr."subscriptionId" = ps."subscriptionId" AND cr."status" IN ('PROVIDER_PENDING','SCHEDULED'))
      OR EXISTS (SELECT 1 FROM billing."CheckoutSession" cs WHERE cs."provider" = ps."provider" AND cs."providerSubscriptionId" = ps."providerSubscriptionId" AND cs."status" IN ('PROVIDER_PENDING','AUTHORIZATION_PENDING','CONFIRMING') AND cs."updatedAt" < CURRENT_TIMESTAMP - INTERVAL '2 minutes')
      OR (ps."status" = 'ACTIVE' AND ps."updatedAt" < CURRENT_TIMESTAMP - INTERVAL '12 hours')
    ) ORDER BY ps."providerSubscriptionId" ASC LIMIT ${batchSize}
  `);
  const reconciliation = new BillingProviderReconciliationService();
  let processed = 0; let failed = 0;
  const failures: Array<{ providerSubscriptionId: string; message: string }> = [];
  for (const row of rows) {
    try { await reconciliation.reconcileOne(row.providerSubscriptionId, "SCHEDULED_RECONCILIATION"); processed += 1; }
    catch (error) {
      failed += 1; const message = error instanceof Error ? error.message : "Unknown reconciliation error";
      failures.push({ providerSubscriptionId: row.providerSubscriptionId, message });
      await recordReconciliationFailure(provider.name, row.providerSubscriptionId, error);
      logger.warn({ provider: provider.name, providerSubscriptionId: row.providerSubscriptionId, error }, "Billing reconciliation candidate failed");
    }
  }
  if (rows.length > 0) logger.info({ provider: provider.name, candidates: rows.length, processed, failed }, "Billing reconciliation cycle completed");
  return { provider: provider.name, trialExpiry, candidates: rows.length, processed, failed, failures };
}

export function startBillingReconciliationWorker() {
  const enabled = (process.env.BILLING_RECONCILIATION_ENABLED ?? "true").trim().toLowerCase() !== "false";
  if (!enabled) { logger.info({ module: "billing-reconciliation" }, "Billing reconciliation worker disabled by configuration"); return () => undefined; }
  const intervalMinutes = positiveInt(process.env.BILLING_RECONCILIATION_INTERVAL_MINUTES, 5, 1440);
  let running = false;
  const run = async () => { if (running) return; running = true; try { await runBillingReconciliationOnce(); } catch (error) { logger.error({ error, module: "billing-reconciliation" }, "Billing reconciliation cycle failed"); } finally { running = false; } };
  const startup = setTimeout(() => { void run(); }, 15_000); const timer = setInterval(() => { void run(); }, intervalMinutes * 60_000);
  startup.unref?.(); timer.unref?.(); logger.info({ intervalMinutes }, "Billing reconciliation worker started");
  return () => { clearTimeout(startup); clearInterval(timer); };
}
