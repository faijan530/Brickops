import { InvoiceType, Prisma, SalesStatus } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { GstTaxService } from "../../sales/service/gst-tax.service";
import { amountToIndianCurrencyWords } from "./amount-in-words";
import { buildInvoicePdf } from "./invoice-pdf";
import { InvoiceProfileService } from "./invoice-profile.service";

type ProfessionalTaxSnapshot = {
  sellerBusinessName?: string | null;
  sellerPhone?: string | null;
  sellerEmail?: string | null;
  sellerState?: string | null;
  sellerPostalCode?: string | null;
  invoiceTerms?: string | null;
  buyerMobile?: string | null;
  buyerEmail?: string | null;
  buyerState?: string | null;
  buyerPostalCode?: string | null;
};

type DocumentIdentity = {
  businessName: string;
  legalName: string | null;
  address: string | null;
  state: string | null;
  stateCode: string | null;
  postalCode: string | null;
  phone: string | null;
  email: string | null;
  gstin: string | null;
  invoiceTerms: string | null;
  source: "ISSUED_SNAPSHOT" | "LEGACY_CURRENT_PROFILE";
};

export class InvoiceService {
  private readonly gstTaxService = new GstTaxService();
  private readonly profileService = new InvoiceProfileService();

  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string) {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access invoices for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
  }

  private async getAuthorizedSnapshot(tenantId: string, userId: string, saleId: string) {
    const snapshot = await prisma.invoiceSnapshot.findFirst({
      where: { tenantId, saleId },
      include: {
        items: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
        sale: { select: { salesStatus: true } }
      }
    });
    if (!snapshot) throw new AppError("Invoice not found", 404, "INVOICE_NOT_FOUND");
    const userPlants = await prisma.userPlant.findMany({ where: { tenantId, userId }, select: { plantId: true } });
    this.ensurePlantAccess(userPlants, snapshot.plantId);
    return snapshot;
  }

  private snapshotIdentity(taxSnapshot: Awaited<ReturnType<GstTaxService["getTaxSnapshot"]>>): DocumentIdentity | null {
    if (!taxSnapshot) return null;
    const identity = taxSnapshot as typeof taxSnapshot & ProfessionalTaxSnapshot;
    const hasIssuedSellerIdentity = Boolean(
      identity.sellerBusinessName ||
      taxSnapshot.sellerLegalName ||
      taxSnapshot.sellerAddress ||
      taxSnapshot.sellerGstin
    );
    if (!hasIssuedSellerIdentity) return null;

    return {
      businessName: identity.sellerBusinessName ?? taxSnapshot.sellerLegalName ?? "Business",
      legalName: taxSnapshot.sellerLegalName ?? null,
      address: taxSnapshot.sellerAddress ?? null,
      state: identity.sellerState ?? null,
      stateCode: taxSnapshot.sellerStateCode ?? null,
      postalCode: identity.sellerPostalCode ?? null,
      phone: identity.sellerPhone ?? null,
      email: identity.sellerEmail ?? null,
      gstin: taxSnapshot.sellerGstin ?? null,
      invoiceTerms: identity.invoiceTerms ?? null,
      source: "ISSUED_SNAPSHOT"
    };
  }

  private async resolveDocumentIdentity(
    tenantId: string,
    userId: string,
    plantId: string,
    taxSnapshot: Awaited<ReturnType<GstTaxService["getTaxSnapshot"]>>
  ): Promise<DocumentIdentity> {
    const issuedIdentity = this.snapshotIdentity(taxSnapshot);
    if (issuedIdentity) return issuedIdentity;

    // Legacy invoices created before E13 may not contain seller display identity.
    // Use the current tenant/plant invoice profile only as a render fallback and
    // never write it back into the historical invoice/tax snapshot.
    const profile = await this.profileService.getProfile(tenantId, userId, plantId);
    const address = [
      profile.addressLine1,
      profile.addressLine2,
      profile.city,
      profile.district,
      profile.state,
      profile.postalCode
    ].map((value) => value?.trim()).filter(Boolean).join(", ") || null;

    return {
      businessName: profile.businessName || profile.legalName || "Business",
      legalName: profile.legalName ?? null,
      address,
      state: profile.state || null,
      stateCode: profile.stateCode ?? null,
      postalCode: profile.postalCode || null,
      phone: profile.phone ?? null,
      email: profile.email ?? null,
      gstin: profile.gstin ?? null,
      invoiceTerms: profile.invoiceTerms ?? null,
      source: "LEGACY_CURRENT_PROFILE"
    };
  }

  async getInvoice(tenantId: string, userId: string, saleId: string) {
    const snapshot = await this.getAuthorizedSnapshot(tenantId, userId, saleId);
    const taxSnapshot = await this.gstTaxService.getTaxSnapshot(tenantId, saleId);
    const documentIdentity = await this.resolveDocumentIdentity(tenantId, userId, snapshot.plantId, taxSnapshot);
    const { sale, ...invoice } = snapshot;
    return {
      ...invoice,
      salesStatus: sale.salesStatus,
      amountInWords: amountToIndianCurrencyWords(snapshot.totalAmount.toString()),
      taxSnapshot,
      documentIdentity
    };
  }

  async listInvoices(input: { tenantId: string; userId: string; plantId?: string; customerName?: string; invoiceType?: InvoiceType; search?: string; dateFrom?: string; dateTo?: string; page?: number; pageSize?: number }) {
    const userPlants = await prisma.userPlant.findMany({ where: { tenantId: input.tenantId, userId: input.userId }, select: { plantId: true } });
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const scopedPlantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 20;
    const where: Prisma.InvoiceSnapshotWhereInput = {
      tenantId: input.tenantId,
      ...(input.plantId ? { plantId: input.plantId } : {}),
      ...(scopedPlantIds && !input.plantId ? { plantId: { in: scopedPlantIds } } : {}),
      ...(input.customerName ? { customerName: { contains: input.customerName, mode: "insensitive" } } : {}),
      ...(input.invoiceType ? { invoiceType: input.invoiceType } : {}),
      ...(input.search ? { OR: [
        { invoiceNumber: { contains: input.search, mode: "insensitive" } },
        { customerName: { contains: input.search, mode: "insensitive" } },
        { customerMobile: { contains: input.search, mode: "insensitive" } },
        { customerGstin: { contains: input.search, mode: "insensitive" } }
      ] } : {}),
      ...(input.dateFrom || input.dateTo ? { salesDate: { ...(input.dateFrom ? { gte: new Date(input.dateFrom) } : {}), ...(input.dateTo ? { lte: new Date(input.dateTo) } : {}) } } : {})
    };
    const activeWhere: Prisma.InvoiceSnapshotWhereInput = {
      ...where,
      sale: { salesStatus: SalesStatus.COMPLETED }
    };
    const cancelledWhere: Prisma.InvoiceSnapshotWhereInput = {
      ...where,
      sale: { salesStatus: SalesStatus.CANCELLED }
    };

    const [rows, total, totals, cancelledInvoices] = await prisma.$transaction([
      prisma.invoiceSnapshot.findMany({
        where,
        include: { sale: { select: { salesStatus: true } } },
        orderBy: [{ salesDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.invoiceSnapshot.count({ where }),
      prisma.invoiceSnapshot.aggregate({
        where: activeWhere,
        _sum: { totalAmount: true, dueAmount: true }
      }),
      prisma.invoiceSnapshot.count({ where: cancelledWhere })
    ]);

    const totalInvoiced = totals._sum.totalAmount ?? new Prisma.Decimal(0);
    const outstanding = totals._sum.dueAmount ?? new Prisma.Decimal(0);
    const collected = totalInvoiced.sub(outstanding);
    const normalizedRows = rows.map(({ sale, ...invoice }) => ({ ...invoice, salesStatus: sale.salesStatus }));

    return {
      rows: normalizedRows,
      total,
      page,
      pageSize,
      summary: {
        invoiceRecords: total,
        cancelledInvoices,
        activeInvoices: total - cancelledInvoices,
        totalInvoiced: totalInvoiced.toString(),
        collected: collected.toString(),
        outstanding: outstanding.toString()
      }
    };
  }

  async getInvoicePdf(tenantId: string, userId: string, saleId: string) {
    const invoice = await this.getAuthorizedSnapshot(tenantId, userId, saleId);
    const taxSnapshot = await this.gstTaxService.getTaxSnapshot(tenantId, saleId);
    const identity = (taxSnapshot ?? {}) as typeof taxSnapshot & ProfessionalTaxSnapshot;
    const documentIdentity = await this.resolveDocumentIdentity(tenantId, userId, invoice.plantId, taxSnapshot);
    const taxLines = (taxSnapshot?.lines ?? []) as Array<any>;
    return buildInvoicePdf({
      companyName: documentIdentity.businessName,
      sellerLegalName: documentIdentity.legalName,
      sellerGstin: documentIdentity.gstin,
      sellerAddress: documentIdentity.address,
      sellerState: documentIdentity.state,
      sellerStateCode: documentIdentity.stateCode,
      sellerPostalCode: documentIdentity.postalCode,
      sellerPhone: documentIdentity.phone,
      sellerEmail: documentIdentity.email,
      invoiceNumber: invoice.invoiceNumber,
      documentType: taxSnapshot?.documentType ?? (invoice.invoiceType === "GST" ? "LEGACY_GST_INVOICE" : "NON_GST_INVOICE"),
      documentStatus: invoice.sale.salesStatus,
      customerName: taxSnapshot?.buyerName ?? invoice.customerName,
      customerGstin: taxSnapshot?.buyerGstin ?? invoice.customerGstin,
      customerAddress: taxSnapshot?.buyerAddress ?? invoice.customerAddress,
      customerMobile: identity?.buyerMobile ?? invoice.customerMobile,
      customerEmail: identity?.buyerEmail ?? null,
      customerState: identity?.buyerState ?? null,
      customerPostalCode: identity?.buyerPostalCode ?? null,
      buyerStateCode: taxSnapshot?.buyerStateCode ?? null,
      placeOfSupplyStateCode: taxSnapshot?.placeOfSupplyStateCode ?? null,
      salesDate: invoice.salesDate.toISOString(),
      items: invoice.items.map((row, index) => {
        const taxLine = taxLines[index];
        return {
          name: row.itemName,
          hsnCode: taxLine?.hsnCode ?? null,
          quantity: row.quantity.toString(),
          rate: row.rate.toString(),
          taxableValue: taxLine?.taxableValue?.toString?.() ?? row.amount.toString(),
          gstRate: taxLine?.gstRate?.toString?.() ?? null,
          cgstAmount: taxLine?.cgstAmount?.toString?.() ?? null,
          sgstAmount: taxLine?.sgstAmount?.toString?.() ?? null,
          igstAmount: taxLine?.igstAmount?.toString?.() ?? null,
          amount: row.amount.toString()
        };
      }),
      itemsTotal: invoice.subtotalAmount.toString(),
      transportationCharge: invoice.transportCharge.toString(),
      taxableAmount: invoice.taxableAmount.toString(),
      gstAmount: invoice.gstAmount.toString(),
      cgstAmount: taxSnapshot?.cgstAmount?.toString?.() ?? null,
      sgstAmount: taxSnapshot?.sgstAmount?.toString?.() ?? null,
      igstAmount: taxSnapshot?.igstAmount?.toString?.() ?? null,
      grandTotal: invoice.totalAmount.toString(),
      amountInWords: amountToIndianCurrencyWords(invoice.totalAmount.toString()),
      paid: invoice.totalAmount.sub(invoice.dueAmount).toString(),
      due: invoice.dueAmount.toString(),
      pricingTaxMode: taxSnapshot?.pricingTaxMode ?? null,
      transportationNotes: invoice.transportNotes,
      invoiceTerms: documentIdentity.invoiceTerms
    });
  }
}
