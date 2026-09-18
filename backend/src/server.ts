import { app } from "./app";
import { config } from "./core/config";
import { verifyVendorSchemaHealth } from "./core/prisma/schema-health";
import { startBillingReconciliationWorker } from "./modules/billing/service/billing-reconciliation.worker";
import { backfillCashierRole } from "./core/prisma/backfill";
import { startNotificationWorkers } from "./modules/notifications/service/notification-workers";

async function start() {
  await verifyVendorSchemaHealth();
  await backfillCashierRole();
  app.listen(config.PORT, () => console.log(`BrickOps API running on port ${config.PORT}`));
  startBillingReconciliationWorker();
  startNotificationWorkers();
}

void start().catch((error) => {
  console.error("Failed to start BrickOps API", error);
  process.exit(1);
});
