import { DispatchStatus, SalesLedgerType, SalesStatus } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

export class DeliveryRepository {
  listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({ where: { tenantId, userId }, select: { plantId: true } });
  }

  findDispatchScoped(input: { tenantId: string; dispatchId: string; plantIds?: string[] }) {
    return prisma.dispatch.findFirst({
      where: {
        tenantId: input.tenantId,
        id: input.dispatchId,
        ...(input.plantIds ? { plantId: { in: input.plantIds } } : {})
      },
      include: { sale: true }
    });
  }

  async list(input: {
    tenantId: string;
    plantIds?: string[];
    plantId?: string;
    saleId?: string;
    dispatchId?: string;
    deliveredBy?: string;
    search?: string;
    deliveredAtFrom?: string;
    deliveredAtTo?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 50;
    const where = {
      tenantId: input.tenantId,
      ...(input.dispatchId ? { dispatchId: input.dispatchId } : {}),
      ...(input.deliveredBy ? { deliveredBy: input.deliveredBy } : {}),
      ...(input.saleId || input.plantId || input.plantIds || input.search
        ? {
            dispatch: {
              ...(input.saleId ? { saleId: input.saleId } : {}),
              ...(input.plantId ? { plantId: input.plantId } : {}),
              ...(input.plantIds && !input.plantId ? { plantId: { in: input.plantIds } } : {}),
              ...(input.search
                ? {
                    OR: [
                      { vehicleNumber: { contains: input.search, mode: "insensitive" as const } },
                      { driverName: { contains: input.search, mode: "insensitive" as const } },
                      { sale: { invoiceNumber: { contains: input.search, mode: "insensitive" as const } } }
                    ]
                  }
                : {})
            }
          }
        : {}),
      ...(input.deliveredAtFrom || input.deliveredAtTo
        ? {
            deliveredAt: {
              ...(input.deliveredAtFrom ? { gte: new Date(input.deliveredAtFrom) } : {}),
              ...(input.deliveredAtTo ? { lte: new Date(input.deliveredAtTo) } : {})
            }
          }
        : {})
    };

    return prisma.$transaction(async (tx) => {
      const [rows, total] = await Promise.all([
        tx.delivery.findMany({
          where,
          include: {
            deliveredByUser: { select: { id: true, fullName: true, mobile: true } },
            dispatch: { include: { sale: { include: { customer: true } } } }
          },
          orderBy: [{ deliveredAt: "desc" }, { createdAt: "desc" }],
          skip: (page - 1) * pageSize,
          take: pageSize
        }),
        tx.delivery.count({ where })
      ]);
      return { rows, total, page, pageSize };
    });
  }

  findById(tenantId: string, id: string) {
    return prisma.delivery.findFirst({
      where: { tenantId, id },
      include: {
        deliveredByUser: { select: { id: true, fullName: true, mobile: true } },
        dispatch: { include: { sale: { include: { customer: true, items: true } } } }
      }
    });
  }

  async create(input: {
    tenantId: string;
    userId: string;
    dispatchId: string;
    deliveredAt: Date;
    deliveryPhotoUrl?: string;
    idempotencyKey: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.delivery.findFirst({ where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey } });
      if (existing) return { delivery: existing, reused: true };

      const dispatch = await tx.dispatch.findFirst({ where: { tenantId: input.tenantId, id: input.dispatchId } });
      if (!dispatch) throw new Error("Dispatch not found");
      if (dispatch.dispatchStatus !== DispatchStatus.IN_TRANSIT && dispatch.dispatchStatus !== DispatchStatus.DELIVERED) {
        throw new Error("Dispatch must be in transit before delivery confirmation");
      }
      const existingCompleted = await tx.delivery.findFirst({ where: { tenantId: input.tenantId, dispatchId: dispatch.id } });
      if (existingCompleted) throw new Error("Delivery already confirmed for this dispatch");

      const delivery = await tx.delivery.create({
        data: {
          tenantId: input.tenantId,
          dispatchId: dispatch.id,
          deliveryPhotoUrl: input.deliveryPhotoUrl,
          deliveredBy: input.userId,
          deliveredAt: input.deliveredAt,
          idempotencyKey: input.idempotencyKey
        }
      });

      await tx.dispatch.update({ where: { id: dispatch.id }, data: { dispatchStatus: DispatchStatus.DELIVERED } });
      await tx.sale.update({ where: { id: dispatch.saleId }, data: { salesStatus: SalesStatus.DELIVERED } });
      await tx.salesLedger.create({
        data: {
          tenantId: input.tenantId,
          saleId: dispatch.saleId,
          ledgerType: SalesLedgerType.DELIVERY_CONFIRMED,
          referenceType: "DELIVERY",
          referenceId: delivery.id,
          createdBy: input.userId
        }
      });
      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          action: "DELIVERY_CONFIRMED",
          entityType: "delivery",
          entityId: delivery.id,
          newValue: delivery as never,
          ipAddress: input.ipAddress
        }
      });

      return { delivery, reused: false };
    });
  }
}
