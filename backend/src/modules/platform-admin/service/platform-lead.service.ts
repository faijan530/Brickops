import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { PlatformAdminAuditRepository } from "../repository/platform-admin-audit.repository";
import { PlatformLeadRepository, type PlatformLeadFilters, type PublicLeadStatus } from "../repository/platform-lead.repository";

type AuditMeta = {
  actorId: string;
  reason?: string;
  correlationId?: string;
  ipAddress?: string;
  userAgent?: string;
};

function snapshotLead(lead: Awaited<ReturnType<PlatformLeadRepository["findById"]>>) {
  if (!lead) return null;
  return {
    ...lead,
    createdAt: lead.createdAt.toISOString(),
    updatedAt: lead.updatedAt.toISOString()
  } as Prisma.InputJsonValue;
}

export class PlatformLeadService {
  private readonly repository = new PlatformLeadRepository();
  private readonly audit = new PlatformAdminAuditRepository();

  list(input: {
    page?: number;
    pageSize?: number;
    search?: string;
    status?: PublicLeadStatus;
    sourcePage?: string;
    dateFrom?: string;
    dateTo?: string;
  }) {
    const filters: PlatformLeadFilters = {
      page: input.page ?? 1,
      pageSize: input.pageSize ?? 50,
      search: input.search || undefined,
      status: input.status,
      sourcePage: input.sourcePage || undefined,
      dateFrom: input.dateFrom ? new Date(`${input.dateFrom}T00:00:00.000+05:30`) : undefined,
      dateTo: input.dateTo ? new Date(`${input.dateTo}T23:59:59.999+05:30`) : undefined
    };
    return this.repository.list(filters);
  }

  async updateStatus(id: string, status: PublicLeadStatus, input: AuditMeta) {
    return prisma.$transaction(async (tx) => {
      const existing = await this.repository.findById(id, tx);
      if (!existing) throw new AppError("Enquiry lead not found", 404, "PUBLIC_LEAD_NOT_FOUND", { userMessage: "This enquiry could not be found. It may have already been removed." });

      if (existing.status === status) return existing;

      const updated = await this.repository.updateStatus(id, status, tx);
      if (!updated) throw new AppError("Enquiry lead not found", 404, "PUBLIC_LEAD_NOT_FOUND", { userMessage: "This enquiry could not be found. Please refresh and try again." });

      await this.audit.create({
        platformAdminId: input.actorId,
        action: "PUBLIC_LEAD_STATUS_CHANGED",
        entityType: "public_lead",
        entityId: id,
        oldValue: snapshotLead(existing) ?? undefined,
        newValue: snapshotLead(updated) ?? undefined,
        reason: input.reason,
        correlationId: input.correlationId,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent
      }, tx);

      return updated;
    });
  }
}
