import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { gstinStateCode, isValidGstin } from "../../../shared/utils/gst";
import {
  GstInvoiceType,
  GstSaleItemInput,
  GstTaxCalculation,
  GstTaxService,
  PricingTaxMode
} from "./gst-tax.service";

const numeric = (value: unknown) => Number(value ?? 0);

/**
 * Compliance hardening around the core GST V2 calculator.
 * Keeps transaction arithmetic in GstTaxService while enforcing production
 * document rules and exposing richer readiness metadata to the UI.
 */
export class GstCompliantTaxService extends GstTaxService {
  async calculate(
    input: {
      tenantId: string;
      plantId: string;
      customerId: string;
      saleDate: Date;
      invoiceType: GstInvoiceType;
      pricingTaxMode?: PricingTaxMode;
      transportCharge?: number;
      items: GstSaleItemInput[];
    },
    db: any = prisma
  ): Promise<GstTaxCalculation> {
    const calculation = await super.calculate(input, db);

    if (input.invoiceType === "GST") {
      if (calculation.buyerGstin && !isValidGstin(calculation.buyerGstin)) {
        throw new AppError(
          "Customer GSTIN is invalid. Correct the customer GSTIN before creating a GST invoice.",
          409,
          "CUSTOMER_GSTIN_INVALID"
        );
      }

      if (calculation.lines.some((line) => line.taxability === "NON_GST")) {
        throw new AppError(
          "A non-GST item cannot be posted on a GST invoice. Use Non-GST billing for that supply.",
          409,
          "GST_NON_GST_ITEM_REQUIRES_NON_GST_INVOICE"
        );
      }

      const allBillOfSupplyItems = calculation.lines.every(
        (line) => line.taxability === "EXEMPT" || line.taxability === "NIL_RATED"
      );
      calculation.documentType = allBillOfSupplyItems ? "BILL_OF_SUPPLY" : "TAX_INVOICE";
    }

    return calculation;
  }

  async upsertRegistration(input: {
    tenantId: string;
    plantId: string;
    userId: string;
    gstRegistered: boolean;
    gstin?: string | null;
    legalName: string;
    tradeName?: string | null;
    address?: string | null;
    stateCode: string;
    brickTaxScheme?: string | null;
    defaultBrickHsnCode?: string | null;
    defaultBrickGstRate?: number | null;
    effectiveFrom?: Date;
  }) {
    if (input.gstRegistered) {
      if (!isValidGstin(input.gstin)) {
        throw new AppError("Enter a valid GSTIN with a correct checksum", 400, "GSTIN_INVALID", { field: "gstin" });
      }
      if (gstinStateCode(input.gstin) !== input.stateCode) {
        throw new AppError(
          "GSTIN state code does not match the selected registration state",
          400,
          "GSTIN_STATE_MISMATCH",
          { field: "stateCode" }
        );
      }
    }
    return super.upsertRegistration(input);
  }

  async getSetup(input: { tenantId: string; plantId: string }) {
    const setup = await super.getSetup(input);
    const [brickProfiles, materialProfiles] = await Promise.all([
      prisma.$queryRaw<Array<{
        brickSizeId: string;
        taxability: "TAXABLE" | "EXEMPT" | "NIL_RATED" | "NON_GST";
        effectiveFrom: Date;
        sourceNote: string | null;
      }>>(Prisma.sql`
        SELECT "brickSizeId", "taxability"::text AS "taxability", "effectiveFrom", "sourceNote"
        FROM "ItemTaxProfile"
        WHERE "tenantId"=${input.tenantId}::uuid AND "itemType"='FINISHED_GOOD'
          AND "isActive"=true AND "effectiveFrom" <= CURRENT_DATE
          AND ("effectiveTo" IS NULL OR "effectiveTo" >= CURRENT_DATE)
          AND "brickSizeId" IS NOT NULL
        ORDER BY "effectiveFrom" DESC, "createdAt" DESC
      `),
      prisma.$queryRaw<Array<{
        materialId: string;
        taxability: "TAXABLE" | "EXEMPT" | "NIL_RATED" | "NON_GST";
        effectiveFrom: Date;
        sourceNote: string | null;
      }>>(Prisma.sql`
        SELECT "materialId", "taxability"::text AS "taxability", "effectiveFrom", "sourceNote"
        FROM "ItemTaxProfile"
        WHERE "tenantId"=${input.tenantId}::uuid AND "itemType"='MATERIAL'
          AND "isActive"=true AND "effectiveFrom" <= CURRENT_DATE
          AND ("effectiveTo" IS NULL OR "effectiveTo" >= CURRENT_DATE)
          AND "materialId" IS NOT NULL
        ORDER BY "effectiveFrom" DESC, "createdAt" DESC
      `)
    ]);

    const brickProfileById = new Map<string, (typeof brickProfiles)[number]>();
    for (const profile of brickProfiles) if (!brickProfileById.has(profile.brickSizeId)) brickProfileById.set(profile.brickSizeId, profile);
    const materialProfileById = new Map<string, (typeof materialProfiles)[number]>();
    for (const profile of materialProfiles) if (!materialProfileById.has(profile.materialId)) materialProfileById.set(profile.materialId, profile);

    const bricks = setup.bricks.map((row) => {
      const profile = brickProfileById.get(row.id);
      const taxability = profile?.taxability ?? (row.gstRate !== null ? "TAXABLE" : null);
      const ready = Boolean(row.hsnCode && taxability && (taxability !== "TAXABLE" || numeric(row.gstRate) > 0));
      return {
        ...row,
        taxability,
        effectiveFrom: profile?.effectiveFrom ?? setup.registration?.effectiveFrom ?? null,
        sourceNote: profile?.sourceNote ?? null,
        ready
      };
    });

    const materials = setup.materials.map((row) => {
      const profile = materialProfileById.get(row.id);
      const taxability = profile?.taxability ?? (row.gstRate !== null ? "TAXABLE" : null);
      const ready = Boolean(row.hsnCode && taxability && (taxability !== "TAXABLE" || numeric(row.gstRate) > 0));
      return {
        ...row,
        taxability,
        effectiveFrom: profile?.effectiveFrom ?? null,
        sourceNote: profile?.sourceNote ?? null,
        ready
      };
    });

    const registration = setup.registration;
    const registrationReady = Boolean(
      registration?.gstRegistered &&
      registration.gstin &&
      isValidGstin(registration.gstin) &&
      gstinStateCode(registration.gstin) === registration.stateCode
    );
    const gstBillingReady = registrationReady && bricks.every((row) => row.ready) && materials.every((row) => row.ready);
    const warnings: string[] = [];
    if (!registration) warnings.push("GST registration settings have not been configured for this plant.");
    else if (!registration.gstRegistered) warnings.push("This plant is marked as not GST registered; GST invoices are disabled.");
    else if (!registrationReady) warnings.push("GST registration details are incomplete or invalid.");
    if (bricks.some((row) => !row.ready)) warnings.push("One or more active brick sizes are missing an HSN/tax profile.");
    if (materials.some((row) => !row.ready)) warnings.push("One or more sellable materials are missing an HSN/tax profile.");

    return {
      ...setup,
      readiness: {
        ...setup.readiness,
        registrationReady,
        bricksReady: bricks.filter((row) => row.ready).length,
        materialsReady: materials.filter((row) => row.ready).length,
        ready: gstBillingReady,
        gstBillingReady,
        warnings
      },
      bricks,
      materials
    };
  }
}
