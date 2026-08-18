import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

export class SaasPlanRepository {
  list(filters: { status?: "ACTIVE" | "INACTIVE"; isPublic?: boolean }) {
    return prisma.saasPlan.findMany({
      where: filters,
      include: { _count: { select: { subscriptions: true } } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }]
    });
  }

  findById(id: string, tx?: Prisma.TransactionClient) {
    return (tx ?? prisma).saasPlan.findUnique({ where: { id } });
  }

  findByCode(code: string, tx?: Prisma.TransactionClient) {
    return (tx ?? prisma).saasPlan.findUnique({ where: { code } });
  }

  countSubscriptions(id: string, tx?: Prisma.TransactionClient) {
    return (tx ?? prisma).tenantSubscription.count({ where: { planId: id } });
  }
}
