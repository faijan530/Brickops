import { prisma } from "../../../core/prisma/client";

export class MaterialStockRepository {
  listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({ where: { tenantId, userId }, select: { plantId: true } });
  }

  list(tenantId: string, plantId?: string, lowOnly?: boolean, plantIds?: string[]) {
    return prisma.materialStock.findMany({
      where: {
        tenantId,
        ...(plantId ? { plantId } : {}),
        ...(plantIds && !plantId ? { plantId: { in: plantIds } } : {}),
        ...(lowOnly ? { currentQuantity: { lt: prisma.materialStock.fields.lowStockThreshold } } : {})
      },
      include: { material: { include: { unit: true } }, plant: true, unit: true },
      orderBy: [{ plantId: "asc" }, { material: { name: "asc" } }]
    });
  }

  async summary(tenantId: string, plantId?: string, plantIds?: string[]) {
    const where = { tenantId, ...(plantId ? { plantId } : {}), ...(plantIds && !plantId ? { plantId: { in: plantIds } } : {}) };
    const [total, byPlant, byMaterial] = await Promise.all([
      prisma.materialStock.aggregate({
        where,
        _sum: { currentQuantity: true },
        _count: { _all: true }
      }),
      prisma.materialStock.groupBy({
        by: ["plantId"],
        where,
        _sum: { currentQuantity: true },
        _count: { _all: true }
      }),
      prisma.materialStock.groupBy({
        by: ["materialId"],
        where,
        _sum: { currentQuantity: true },
        _count: { _all: true }
      })
    ]);

    const [plants, materials] = await Promise.all([
      prisma.plant.findMany({
        where: { tenantId, id: { in: byPlant.map((row) => row.plantId) } },
        select: { id: true, name: true }
      }),
      prisma.materialType.findMany({
        where: { tenantId, id: { in: byMaterial.map((row) => row.materialId) } },
        select: { id: true, name: true }
      })
    ]);

    const lowStockRows = await prisma.materialStock.findMany({
      where: { tenantId, ...(plantId ? { plantId } : {}), ...(plantIds && !plantId ? { plantId: { in: plantIds } } : {}), currentQuantity: { lt: prisma.materialStock.fields.lowStockThreshold } },
      select: { materialId: true }
    });

    const plantMap = new Map(plants.map((p) => [p.id, p.name]));
    const materialMap = new Map(materials.map((m) => [m.id, m.name]));

    return {
      totalStockQuantity: String(total._sum.currentQuantity ?? 0),
      totalStockRows: total._count._all,
      lowStockMaterialCount: new Set(lowStockRows.map((row) => row.materialId)).size,
      byPlant: byPlant.map((row) => ({
        plantId: row.plantId,
        plantName: plantMap.get(row.plantId) ?? row.plantId,
        totalStockQuantity: String(row._sum.currentQuantity ?? 0),
        materialCount: row._count._all
      })),
      byMaterial: byMaterial.map((row) => ({
        materialId: row.materialId,
        materialName: materialMap.get(row.materialId) ?? row.materialId,
        totalStockQuantity: String(row._sum.currentQuantity ?? 0),
        plantCount: row._count._all
      }))
    };
  }

  findById(tenantId: string, id: string) {
    return prisma.materialStock.findFirst({
      where: { tenantId, id },
      include: { material: true, plant: true, unit: true }
    });
  }

  updateThreshold(input: { tenantId: string; stockId: string; lowStockThreshold: number }) {
    return prisma.materialStock.update({
      where: { id: input.stockId },
      data: { lowStockThreshold: input.lowStockThreshold }
    });
  }
}
