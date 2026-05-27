import { prisma } from "../../../core/prisma/client";

export class DashboardSyncRepository {
  upsertCache(input: { tenantId: string; userId: string; dashboardType: string; payload: unknown; ttlMinutes?: number }) {
    const expiresAt = new Date(Date.now() + (input.ttlMinutes ?? 15) * 60_000);
    return prisma.dashboardCache.upsert({
      where: {
        tenantId_userId_dashboardType: {
          tenantId: input.tenantId,
          userId: input.userId,
          dashboardType: input.dashboardType
        }
      },
      create: {
        tenantId: input.tenantId,
        userId: input.userId,
        dashboardType: input.dashboardType,
        cachePayload: input.payload as never,
        expiresAt
      },
      update: {
        cachePayload: input.payload as never,
        generatedAt: new Date(),
        expiresAt
      }
    });
  }

  getCache(input: { tenantId: string; userId: string; dashboardType: string }) {
    return prisma.dashboardCache.findUnique({
      where: {
        tenantId_userId_dashboardType: {
          tenantId: input.tenantId,
          userId: input.userId,
          dashboardType: input.dashboardType
        }
      }
    });
  }
}

