import { app } from "./app";
import { config } from "./core/config";
import { logger } from "./core/logger";
import { verifyVendorSchemaHealth } from "./core/prisma/schema-health";
import { backfillCashierRole } from "./core/prisma/backfill";

const start = async () => {
  await verifyVendorSchemaHealth();
  await backfillCashierRole();
  app.listen(config.PORT, () => {
    logger.info({ port: config.PORT }, "BrickOps backend started");
  });
};

start().catch((error) => {
  logger.error({ err: error }, "Backend failed to start due to schema health check failure");
  process.exit(1);
});
