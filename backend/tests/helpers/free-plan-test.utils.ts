import { prisma } from "../../src/core/prisma/client";

export async function disableFreeAcquisitionForTest() {
  const free = await prisma.saasPlan.findUniqueOrThrow({ where: { code: "FREE" } });
  const original = { status: free.status, isPublic: free.isPublic };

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
    }
  };
}
