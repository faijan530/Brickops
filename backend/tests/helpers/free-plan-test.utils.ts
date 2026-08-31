import { config } from "../../src/core/config";
import { prisma } from "../../src/core/prisma/client";

export async function disableFreeAcquisitionForTest() {
  const free = await prisma.saasPlan.findUniqueOrThrow({ where: { code: "FREE" } });
  const original = { status: free.status, isPublic: free.isPublic };
  const originalEnableFreePlan = config.ENABLE_FREE_PLAN;

  // FREE acquisition is controlled by both master-data visibility and the runtime
  // feature flag. Disable both so tests are deterministic even when a developer's
  // local .env intentionally enables the free plan.
  (config as any).ENABLE_FREE_PLAN = false;
  await prisma.saasPlan.update({
    where: { id: free.id },
    data: { status: "INACTIVE", isPublic: false }
  });

  return {
    freePlanId: free.id,
    restore: async () => {
      await prisma.saasPlan.update({
        where: { id: free.id },
        data: original
      });
      (config as any).ENABLE_FREE_PLAN = originalEnableFreePlan;
    }
  };
}
