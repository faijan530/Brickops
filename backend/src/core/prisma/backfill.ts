import { prisma } from "./client";
import { logger } from "../logger";

export const backfillCashierRole = async (): Promise<void> => {
  try {
    const tenants = await prisma.tenant.findMany({ select: { id: true, businessName: true } });
    logger.info({ tenantCount: tenants.length }, "Starting Cashier role backfill for tenants");

    let backfilledCount = 0;
    for (const tenant of tenants) {
      const cashierRole = await prisma.role.findFirst({
        where: { tenantId: tenant.id, name: "Cashier" }
      });

      if (!cashierRole) {
        await prisma.role.create({
          data: {
            tenantId: tenant.id,
            name: "Cashier",
            permissions: []
          }
        });
        backfilledCount++;
      }
    }

    logger.info({ backfilledCount }, "Cashier role backfill completed successfully");
  } catch (error) {
    logger.error({ err: error }, "Failed to backfill Cashier role");
  }
};
