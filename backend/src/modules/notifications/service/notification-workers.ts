import { logger } from "../../../core/logger";
import { notificationDeliveryWorker } from "./notification-delivery.worker";
import { notificationOutboxWorker } from "./notification-outbox.worker";

let wakeNotificationWorker: (() => void) | null = null;

export function requestNotificationWorkerRun() {
  wakeNotificationWorker?.();
}

function positiveInt(value: string | undefined, fallback: number, max: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= max ? parsed : fallback;
}

export async function runNotificationWorkersOnce() {
  const batchSize = positiveInt(process.env.NOTIFICATION_WORKER_BATCH_SIZE, 25, 100);
  const outbox = await notificationOutboxWorker.runOnce(batchSize);
  const delivery = await notificationDeliveryWorker.runOnce(batchSize);

  if (outbox.claimed > 0 || delivery.claimed > 0) {
    logger.info({
      module: "notification-worker",
      outbox,
      delivery
    }, "notification worker cycle completed");
  }

  return { outbox, delivery };
}

export function startNotificationWorkers() {
  const enabled = (process.env.NOTIFICATION_WORKER_ENABLED ?? "true").trim().toLowerCase() !== "false";
  if (!enabled) {
    logger.info({ module: "notification-worker" }, "notification worker disabled by configuration");
    return () => undefined;
  }

  const intervalSeconds = positiveInt(process.env.NOTIFICATION_WORKER_INTERVAL_SECONDS, 10, 3600);
  let running = false;

  const run = async () => {
    if (running) return;
    running = true;
    try {
      await runNotificationWorkersOnce();
    } catch (error) {
      logger.error({
        module: "notification-worker",
        errorName: error instanceof Error ? error.name : "UnknownError"
      }, "notification worker cycle failed");
    } finally {
      running = false;
    }
  };

  wakeNotificationWorker = () => { void run(); };

  const startup = setTimeout(() => { void run(); }, 10_000);
  const timer = setInterval(() => { void run(); }, intervalSeconds * 1000);
  startup.unref?.();
  timer.unref?.();

  logger.info({ intervalSeconds }, "notification worker started");
  return () => {
    wakeNotificationWorker = null;
    clearTimeout(startup);
    clearInterval(timer);
  };
}
