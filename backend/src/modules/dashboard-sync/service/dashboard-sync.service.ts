import { DashboardSyncRepository } from "../repository/dashboard-sync.repository";

export class DashboardSyncService {
  private readonly repo = new DashboardSyncRepository();

  async getSnapshot(input: { tenantId: string; userId: string }) {
    const [summary, alerts] = await Promise.all([
      this.repo.getCache({ tenantId: input.tenantId, userId: input.userId, dashboardType: "summary" }),
      this.repo.getCache({ tenantId: input.tenantId, userId: input.userId, dashboardType: "alerts" })
    ]);
    return {
      summary: summary?.cachePayload ?? null,
      alerts: alerts?.cachePayload ?? null,
      generatedAt: new Date().toISOString()
    };
  }
}

