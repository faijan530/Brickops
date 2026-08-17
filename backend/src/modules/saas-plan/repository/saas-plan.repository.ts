import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

export class SaasPlanRepository {
  list(filters: { status?: "ACTIVE" | "INACTIVE"; isPublic?: boolean }) {
    return prisma.saasPlan.findMany({ where: filters, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
  }

  findById(id: string, tx?: Prisma.TransactionClient) {
    return (tx ?? prisma).saasPlan.findUnique({ where: { id } });
  }

  findByCode(code: string, tx?: Prisma.TransactionClient) {
    return (tx ?? prisma).saasPlan.findUnique({ where: { code } });
  }
}
