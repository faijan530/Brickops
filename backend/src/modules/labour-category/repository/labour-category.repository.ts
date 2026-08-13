import { prisma } from "../../../core/prisma/client";
import { EntityStatus, Prisma } from "@prisma/client";

export class LabourCategoryRepository {
  async create(input: {
    tenantId: string;
    name: string;
    description?: string | null;
    createdBy: string;
  }) {
    return prisma.labourCategory.create({
      data: {
        tenantId: input.tenantId,
        name: input.name.trim(),
        description: input.description?.trim() || null,
        status: EntityStatus.ACTIVE,
        createdBy: input.createdBy
      }
    });
  }

  async findById(tenantId: string, id: string) {
    return prisma.labourCategory.findFirst({
      where: { tenantId, id, deletedAt: null }
    });
  }

  async findByName(tenantId: string, name: string) {
    return prisma.labourCategory.findFirst({
      where: {
        tenantId,
        name: { equals: name.trim(), mode: "insensitive" },
        deletedAt: null
      }
    });
  }

  async findMany(input: {
    tenantId: string;
    status?: EntityStatus;
    search?: string;
    page: number;
    pageSize: number;
  }) {
    const where: Prisma.LabourCategoryWhereInput = {
      tenantId: input.tenantId,
      deletedAt: null,
      ...(input.status ? { status: input.status } : {}),
      ...(input.search
        ? {
            OR: [
              { name: { contains: input.search, mode: "insensitive" } },
              { description: { contains: input.search, mode: "insensitive" } }
            ]
          }
        : {})
    };

    const [items, total] = await Promise.all([
      prisma.labourCategory.findMany({
        where,
        orderBy: [{ name: "asc" }],
        skip: (input.page - 1) * input.pageSize,
        take: input.pageSize
      }),
      prisma.labourCategory.count({ where })
    ]);

    return { items, total, page: input.page, pageSize: input.pageSize };
  }

  async update(tenantId: string, id: string, data: { name?: string; description?: string | null }) {
    return prisma.labourCategory.update({
      where: { id },
      data: {
        ...(data.name ? { name: data.name.trim() } : {}),
        ...(data.description !== undefined ? { description: data.description?.trim() || null } : {})
      }
    });
  }

  async updateStatus(tenantId: string, id: string, status: EntityStatus) {
    return prisma.labourCategory.update({
      where: { id },
      data: { status }
    });
  }

  async checkUsage(tenantId: string, id: string) {
    const count = await prisma.labourWorkEntry.count({
      where: { tenantId, labourCategoryId: id }
    });
    return count;
  }
}
