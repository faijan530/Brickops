import { endOfDay, endOfMonth, endOfWeek, parseISO, startOfDay, startOfMonth, startOfWeek } from "date-fns";
import { prisma } from "../../../core/prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { ProductionDashboardRepository } from "../repository/production-dashboard.repository";

type DashboardPreset = "TODAY" | "WEEK" | "MONTH";

export class ProductionDashboardService {
  private readonly repo = new ProductionDashboardRepository();

  private async listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({ where: { tenantId, userId }, select: { plantId: true } });
  }

  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string) {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access production dashboard for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
  }

  private resolveRange(input: { fromDate?: string; toDate?: string; preset?: DashboardPreset }) {
    const now = new Date();
    if (input.fromDate && input.toDate) {
      return { from: startOfDay(parseISO(input.fromDate)), to: endOfDay(parseISO(input.toDate)), preset: "CUSTOM" as const };
    }

    if (input.preset === "MONTH") {
      return { from: startOfMonth(now), to: endOfMonth(now), preset: "MONTH" as const };
    }

    if (input.preset === "WEEK") {
      return { from: startOfWeek(now, { weekStartsOn: 1 }), to: endOfWeek(now, { weekStartsOn: 1 }), preset: "WEEK" as const };
    }

    return { from: startOfDay(now), to: endOfDay(now), preset: "TODAY" as const };
  }

  async getSummary(input: {
    tenantId: string;
    userId: string;
    plantId?: string;
    fromDate?: string;
    toDate?: string;
    preset?: DashboardPreset;
  }) {
    const userPlants = await this.listUserPlants(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const scopedPlantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    const range = this.resolveRange({ fromDate: input.fromDate, toDate: input.toDate, preset: input.preset });

    const summary = await this.repo.getSummary({
      tenantId: input.tenantId,
      plantId: input.plantId,
      plantIds: scopedPlantIds,
      range: { from: range.from, to: range.to }
    });

    return {
      filters: {
        plantId: input.plantId ?? null,
        fromDate: range.from.toISOString(),
        toDate: range.to.toISOString(),
        preset: range.preset
      },
      ...summary
    };
  }
}
