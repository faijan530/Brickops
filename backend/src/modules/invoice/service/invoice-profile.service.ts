import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { GstTaxService, stateCodeFrom } from "../../sales/service/gst-tax.service";

type InvoiceProfileRow = {
  id: string;
  tenantId: string;
  plantId: string;
  businessName: string;
  legalName: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  district: string | null;
  state: string;
  stateCode: string | null;
  postalCode: string;
  phone: string | null;
  email: string | null;
  invoiceTerms: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type QueryClient = Pick<Prisma.TransactionClient, "$queryRaw">;

export type UpdateInvoiceProfileInput = {
  tenantId: string;
  userId: string;
  plantId: string;
  businessName: string;
  legalName?: string | null;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  district?: string | null;
  state: string;
  stateCode?: string | null;
  postalCode: string;
  phone?: string | null;
  email?: string | null;
  invoiceTerms?: string | null;
};

const clean = (value?: string | null) => {
  const normalized = value?.trim();
  return normalized ? normalized : null;
};

const auditProfile = (row: InvoiceProfileRow) => ({
  businessName: row.businessName,
  legalName: row.legalName,
  addressLine1: row.addressLine1,
  addressLine2: row.addressLine2,
  city: row.city,
  district: row.district,
  state: row.state,
  stateCode: row.stateCode,
  postalCode: row.postalCode,
  phone: row.phone,
  email: row.email,
  invoiceTerms: row.invoiceTerms
});

export class InvoiceProfileService {
  private readonly gstTaxService = new GstTaxService();

  private async assertPlantAccess(tenantId: string, userId: string, plantId: string) {
    const plant = await prisma.plant.findFirst({
      where: { id: plantId, tenantId, deletedAt: null },
      select: { id: true, name: true, address: true, state: true, district: true, mobile: true }
    });
    if (!plant) throw new AppError("Plant not found", 404, "PLANT_NOT_FOUND");

    const memberships = await prisma.userPlant.findMany({
      where: { tenantId, userId },
      select: { plantId: true }
    });
    if (memberships.length > 0 && !memberships.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to manage invoice settings for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
    return plant;
  }

  private async getSavedProfile(tenantId: string, plantId: string, db: QueryClient = prisma) {
    const rows = await db.$queryRaw<InvoiceProfileRow[]>(Prisma.sql`
      SELECT *
      FROM "BusinessInvoiceProfile"
      WHERE "tenantId" = ${tenantId}::uuid
        AND "plantId" = ${plantId}::uuid
      LIMIT 1
    `);
    return rows[0] ?? null;
  }

  async getProfile(tenantId: string, userId: string, plantId: string) {
    const plant = await this.assertPlantAccess(tenantId, userId, plantId);
    const [tenant, profile, registration] = await Promise.all([
      prisma.tenant.findFirst({
        where: { id: tenantId, deletedAt: null },
        select: {
          businessName: true,
          legalName: true,
          gstin: true,
          address: true,
          state: true,
          district: true,
          pincode: true,
          mobile: true,
          email: true
        }
      }),
      this.getSavedProfile(tenantId, plantId),
      this.gstTaxService.getRegistration({ tenantId, plantId })
    ]);
    if (!tenant) throw new AppError("Tenant not found", 404, "TENANT_NOT_FOUND");

    const effective = profile ?? {
      id: null,
      tenantId,
      plantId,
      businessName: registration?.tradeName ?? tenant.businessName,
      legalName: registration?.legalName ?? tenant.legalName ?? null,
      addressLine1: registration?.address ?? tenant.address ?? plant.address,
      addressLine2: null,
      city: "",
      district: (tenant.district ?? plant.district) || null,
      state: tenant.state ?? plant.state,
      stateCode: registration?.stateCode ?? stateCodeFrom(tenant.state ?? plant.state, registration?.gstin ?? tenant.gstin),
      postalCode: tenant.pincode ?? "",
      phone: tenant.mobile ?? plant.mobile ?? null,
      email: tenant.email ?? null,
      invoiceTerms: null,
      createdAt: null,
      updatedAt: null
    };

    const missingRequired = [
      !clean(effective.businessName) ? "businessName" : null,
      !clean(effective.addressLine1) ? "addressLine1" : null,
      !clean(effective.city) ? "city" : null,
      !clean(effective.state) ? "state" : null,
      !clean(effective.stateCode) ? "stateCode" : null,
      !clean(effective.postalCode) ? "postalCode" : null
    ].filter((value): value is string => Boolean(value));

    return {
      ...effective,
      gstin: registration?.gstin ?? tenant.gstin ?? null,
      saved: Boolean(profile),
      readiness: {
        ready: missingRequired.length === 0,
        missingRequired
      }
    };
  }

  async upsertProfile(input: UpdateInvoiceProfileInput) {
    await this.assertPlantAccess(input.tenantId, input.userId, input.plantId);

    const businessName = input.businessName.trim();
    const addressLine1 = input.addressLine1.trim();
    const city = input.city.trim();
    const state = input.state.trim();
    const postalCode = input.postalCode.trim();
    const providedStateCode = clean(input.stateCode);
    const derivedStateCode = stateCodeFrom(state);

    if (providedStateCode && derivedStateCode && providedStateCode !== derivedStateCode) {
      throw new AppError(
        "State code does not match the selected state",
        400,
        "INVOICE_PROFILE_STATE_MISMATCH",
        { field: "stateCode" }
      );
    }

    const stateCode = providedStateCode ?? derivedStateCode;
    if (!stateCode) {
      throw new AppError(
        "Select a valid Indian state so its state code can be determined",
        400,
        "INVOICE_PROFILE_STATE_CODE_REQUIRED",
        { field: "state" }
      );
    }

    const registration = await this.gstTaxService.getRegistration({ tenantId: input.tenantId, plantId: input.plantId });
    if (registration?.gstRegistered && registration.stateCode !== stateCode) {
      throw new AppError(
        "Invoice profile state must match this plant's GST registration state",
        400,
        "INVOICE_PROFILE_GST_STATE_MISMATCH",
        { field: "stateCode" }
      );
    }

    await prisma.$transaction(async (tx) => {
      const previous = await this.getSavedProfile(input.tenantId, input.plantId, tx);
      const rows = await tx.$queryRaw<InvoiceProfileRow[]>(Prisma.sql`
        INSERT INTO "BusinessInvoiceProfile" (
          "id", "tenantId", "plantId", "businessName", "legalName",
          "addressLine1", "addressLine2", "city", "district", "state", "stateCode", "postalCode",
          "phone", "email", "invoiceTerms", "createdAt", "updatedAt"
        ) VALUES (
          ${randomUUID()}::uuid, ${input.tenantId}::uuid, ${input.plantId}::uuid, ${businessName}, ${clean(input.legalName)},
          ${addressLine1}, ${clean(input.addressLine2)}, ${city}, ${clean(input.district)}, ${state}, ${stateCode}, ${postalCode},
          ${clean(input.phone)}, ${clean(input.email)?.toLowerCase() ?? null}, ${clean(input.invoiceTerms)}, NOW(), NOW()
        )
        ON CONFLICT ("tenantId", "plantId") DO UPDATE SET
          "businessName" = EXCLUDED."businessName",
          "legalName" = EXCLUDED."legalName",
          "addressLine1" = EXCLUDED."addressLine1",
          "addressLine2" = EXCLUDED."addressLine2",
          "city" = EXCLUDED."city",
          "district" = EXCLUDED."district",
          "state" = EXCLUDED."state",
          "stateCode" = EXCLUDED."stateCode",
          "postalCode" = EXCLUDED."postalCode",
          "phone" = EXCLUDED."phone",
          "email" = EXCLUDED."email",
          "invoiceTerms" = EXCLUDED."invoiceTerms",
          "updatedAt" = NOW()
        RETURNING *
      `);
      const saved = rows[0]!;

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          plantId: input.plantId,
          action: previous ? "INVOICE_PROFILE_UPDATED" : "INVOICE_PROFILE_CREATED",
          entityType: "business_invoice_profile",
          entityId: saved.id,
          ...(previous ? { oldValue: auditProfile(previous) as never } : {}),
          newValue: auditProfile(saved) as never
        }
      });
    });

    // Keep GET and PUT contracts identical for web/mobile clients. This also
    // re-evaluates GSTIN and readiness from their authoritative sources.
    return this.getProfile(input.tenantId, input.userId, input.plantId);
  }
}