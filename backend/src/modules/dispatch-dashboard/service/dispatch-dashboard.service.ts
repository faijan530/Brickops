import { prisma } from "../../../core/prisma/client";

export class DispatchDashboardService {
  async summary(tenantId: string) {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    const [pendingDispatches, inTransit, todayDeliveries, byVehicle] = await Promise.all([
      prisma.dispatch.count({ where: { tenantId, dispatchStatus: "PENDING" } }),
      prisma.dispatch.count({ where: { tenantId, dispatchStatus: "IN_TRANSIT" } }),
      prisma.delivery.count({ where: { tenantId, deliveredAt: { gte: start, lt: end } } }),
      prisma.dispatch.groupBy({ by: ["vehicleNumber"], where: { tenantId, dispatchDate: { gte: start, lt: end } }, _count: { _all: true } })
    ]);

    return {
      pendingDispatches,
      inTransit,
      todayDeliveries,
      vehicleSummary: byVehicle.map((row) => ({ vehicleNumber: row.vehicleNumber, trips: row._count._all }))
    };
  }
}
