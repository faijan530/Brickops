import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { InvoiceService } from "../../invoice/service/invoice.service";
import { CustomerPaymentReceiptService } from "../../customer-payment/service/customer-payment-receipt.service";

type ShareType = "INVOICE" | "STATEMENT" | "PAYMENT_RECEIPT" | "OUTSTANDING_REMINDER" | "ORDER" | "CHALLAN";

const analyticsEvent: Record<ShareType, string> = {
  INVOICE: "invoice_share_started",
  STATEMENT: "statement_share_started",
  PAYMENT_RECEIPT: "payment_receipt_share_started",
  OUTSTANDING_REMINDER: "outstanding_reminder_share_started",
  ORDER: "order_share_started",
  CHALLAN: "challan_share_started"
};

function normalizeIndianMobile(mobile?: string | null) {
  return mobile && /^[6-9]\d{9}$/.test(mobile) ? `91${mobile}` : null;
}

export class CustomerCommunicationService {
  private readonly invoiceService = new InvoiceService();
  private readonly receiptService = new CustomerPaymentReceiptService();

  async reminderPreview(tenantId: string, userId: string, customerId: string) {
    // Current Customer Statement access is tenant-level for the allowed financial roles.
    // Keep P2C-02 aligned with that existing contract; CS03 later hardens statement plant
    // scope centrally so sharing automatically inherits the same authority.
    const [customer, summary, tenant] = await Promise.all([
      prisma.customer.findFirst({ where: { tenantId, id: customerId, deletedAt: null }, select: { id: true, name: true, mobile: true } }),
      prisma.customerAccountSummary.findFirst({ where: { tenantId, customerId } }),
      prisma.tenant.findUnique({ where: { id: tenantId }, select: { businessName: true } })
    ]);
    if (!customer) throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");

    // Keep userId part of the service contract so the central statement authorization
    // hardening can be adopted without changing this endpoint shape.
    void userId;

    const outstanding = Math.max(0, Number(summary?.currentOutstanding ?? 0));
    if (outstanding <= 0) {
      throw new AppError("This customer has no outstanding amount to remind about", 409, "CUSTOMER_NO_OUTSTANDING");
    }

    const businessName = tenant?.businessName ?? "Business";
    const amount = outstanding.toFixed(2);
    return {
      customerId: customer.id,
      customerName: customer.name,
      businessName,
      outstanding: amount,
      mobile: customer.mobile,
      whatsappMobile: normalizeIndianMobile(customer.mobile),
      message: `Hello ${customer.name},\nYour current outstanding with ${businessName} is ₹${amount}.\nPlease find the latest statement attached/shared for reference.\nThank you.`
    };
  }

  private async authorizeShare(tenantId: string, userId: string, type: ShareType, entityId: string) {
    if (type === "INVOICE") {
      await this.invoiceService.getInvoice(tenantId, userId, entityId);
      return;
    }

    if (type === "PAYMENT_RECEIPT") {
      await this.receiptService.getReceipt(tenantId, userId, entityId);
      return;
    }

    if (type === "STATEMENT" || type === "OUTSTANDING_REMINDER") {
      const customer = await prisma.customer.findFirst({
        where: { tenantId, id: entityId, deletedAt: null },
        select: { id: true }
      });
      if (!customer) throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");
      if (type === "OUTSTANDING_REMINDER") await this.reminderPreview(tenantId, userId, entityId);
      return;
    }

    throw new AppError(
      type === "ORDER"
        ? "Order sharing requires the P2B-04 Orders source module"
        : "Challan sharing requires the P2B-01 Dispatch/Challan source module",
      409,
      "COMMUNICATION_SOURCE_UNAVAILABLE"
    );
  }

  async recordShareStarted(input: {
    tenantId: string;
    userId: string;
    type: ShareType;
    entityId: string;
    ipAddress?: string;
  }) {
    await this.authorizeShare(input.tenantId, input.userId, input.type, input.entityId);

    const eventName = analyticsEvent[input.type];
    await prisma.auditLog.create({
      data: {
        tenantId: input.tenantId,
        userId: input.userId,
        action: "SHARE_INITIATED",
        entityType: input.type.toLowerCase(),
        entityId: input.entityId,
        newValue: { eventName } as never,
        ipAddress: input.ipAddress
      }
    });

    return { eventName, deliveryStatus: "UNKNOWN_NATIVE_SHARE" as const };
  }
}
