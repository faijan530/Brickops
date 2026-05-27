import { prisma } from "../../../core/prisma/client";

export class ExportsRepository {
  create(input: { tenantId: string; generatedBy: string; reportType: string; fileUrl: string; queryHash: string }) {
    return prisma.reportExport.create({ data: input });
  }

  list(input: { tenantId: string; generatedBy?: string; page?: number; pageSize?: number }) {
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 20;
    return prisma.reportExport.findMany({
      where: { tenantId: input.tenantId, ...(input.generatedBy ? { generatedBy: input.generatedBy } : {}) },
      orderBy: { generatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize
    });
  }
}

