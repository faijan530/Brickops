import { logger } from "../../../core/logger";
import { lowStockNotificationEvaluator } from "./low-stock-notification.evaluator";
import { operationalAlertNotificationEvaluator } from "./operational-alert-notification.evaluator";
import { subscriptionRiskNotificationEvaluator } from "./subscription-risk-notification.evaluator";

function positiveInt(value: string | undefined, fallback: number, max: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= max ? parsed : fallback;
}

export async function runNotificationEvaluatorsOnce() {
  const batchSize = positiveInt(process.env.NOTIFICATION_EVALUATOR_BATCH_SIZE, 100, 500);
  const lowStock = await lowStockNotificationEvaluator.runOnce(batchSize);
  const operationalAlert = await operationalAlertNotificationEvaluator.runOnce(batchSize);
  const subscriptionRisk = await subscriptionRiskNotificationEvaluator.runOnce(batchSize);

  if (lowStock.activated > 0 || lowStock.cleared > 0) {
    logger.info({
      module: "notification-evaluator",
      evaluator: "low-stock",
      lowStock
    }, "notification evaluator cycle changed condition state");
  }

  if (operationalAlert.enqueued > 0) {
    logger.info({
      module: "notification-evaluator",
      evaluator: "operational-alert",
      operationalAlert
    }, "notification evaluator cycle enqueued operational alerts");
  }

  if (subscriptionRisk.activated > 0 || subscriptionRisk.cleared > 0) {
    logger.info({
      module: "notification-evaluator",
      evaluator: "subscription-risk",
      subscriptionRisk
    }, "notification evaluator cycle changed condition state");
  }

  return { lowStock, operationalAlert, subscriptionRisk };
}

export function startNotificationEvaluators() {
  const enabled = (process.env.NOTIFICATION_EVALUATOR_ENABLED ?? "true").trim().toLowerCase() !== "false";
  if (!enabled) {
    logger.info({ module: "notification-evaluator" }, "notification evaluator disabled by configuration");
    return () => undefined;
  }

  const intervalSeconds = positiveInt(process.env.NOTIFICATION_EVALUATOR_INTERVAL_SECONDS, 60, 3600);
  let running = false;

  const run = async () => {
    if (running) return;
    running = true;
    try {
      await runNotificationEvaluatorsOnce();
    } catch (error) {
      logger.error({
        module: "notification-evaluator",
        errorName: error instanceof Error ? error.name : "UnknownError"
      }, "notification evaluator cycle failed");
    } finally {
      running = false;
    }
  };

  const startup = setTimeout(() => { void run(); }, 20_000);
  const timer = setInterval(() => { void run(); }, intervalSeconds * 1000);
  startup.unref?.();
  timer.unref?.();

  logger.info({ intervalSeconds }, "notification evaluator started");
  return () => {
    clearTimeout(startup);
    clearInterval(timer);
  };
}
