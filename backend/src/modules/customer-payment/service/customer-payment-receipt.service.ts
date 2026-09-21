import { createHash } from "node:crypto";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { resolveOperationalPlantScope } from "../../../shared/security/plant-scope";
import { buildCustomerPaymentReceiptPdf } from "./customer-payment-receipt-pdf";

function receiptNumber(paymentId: string, paymentDate: Date) {
  const date = paymentDate.toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = createHash("sha256").update(paymentId).digest("hex").slice(0, 8).toUpperCase();
  return `PAY-${date}-${suffix}`;
}

export class CustomerPaymentReceiptService {
  private async getAuthorizedPayment(tenantId: string, userId: string, paymentId: string) {
    const [payment, scope] = await Promise.all([
      prisma.customerPayment.findFirst({
        where: { tenantId, id: paymentId },
        include: {
          customer: { select: { id: true, name: true, mobile: true } },
          receivedByUser: { select: { fullName: true } },
          cashier: { select: { id: true, plantId: true, user: { select: { fullName: true } } } },
          allocations: {
            select: {
              saleId: true,
              amount: true,
              sale: { select: { plantId: true } }
            }
          }
        }
      }),
      resolveOperationalPlantScope(tenantId, userId)
    ]);

    if (!payment) throw new AppError("Customer payment not found", 404, "CUSTOMER_PAYMENT_NOT_FOUND");

    if (!scope.allPlants) {
      const referencedPlantIds = new Set<string>();
      if (payment.cashier?.plantId) referencedPlantIds.add(payment.cashier.plantId);
      for (const allocation of payment.allocations) referencedPlantIds.add(allocation.sale.plantId);

      if (referencedPlantIds.size === 0) {
        throw new AppError(
          "Payment receipt Plant scope cannot be verified",
          403,
          "PAYMENT_RECEIPT_SCOPE_UNVERIFIABLE",
          {
            userMessage:
              "This payment is not linked to a Plant-scoped sale or cashier, so the full receipt can only be viewed by the Owner."
          }
        );
      }

      if ([...referencedPlantIds].some((plantId) => !scope.plantIds.includes(plantId))) {
        throw new AppError("You are not authorized to access this payment receipt", 403, "PLANT_ACCESS_FORBIDDEN");
      }
    }

    return payment;
  }

  async getReceipt(tenantId: string, userId: string, paymentId: string) {
    const payment = await this.getAuthorizedPayment(tenantId, userId, paymentId);
    const [summary, tenant] = await Promise.all([
      prisma.customerAccountSummary.findFirst({ where: { tenantId, customerId: payment.customerId } }),
      prisma.tenant.findUnique({ where: { id: tenantId }, select: { businessName: true } })
    ]);

    const currentOutstanding = Math.max(0, Number(summary?.currentOutstanding ?? 0));
    const availableAdvance = Math.max(0, Number(summary?.availableAdvance ?? 0));

    return {
      receiptNumber: receiptNumber(payment.id, payment.paymentDate),
      businessName: tenant?.businessName ?? "Business",
      payment: {
        id: payment.id,
        customerId: payment.customerId,
        amount: payment.amount.toString(),
        paymentMethod: payment.paymentMethod,
        paymentDate: payment.paymentDate.toISOString(),
        status: payment.status,
        notes: payment.notes,
        createdAt: payment.createdAt.toISOString(),
        customer: payment.customer,
        receivedBy: payment.receivedByUser?.fullName ?? null,
        cashier: payment.cashier ? { id: payment.cashier.id, name: payment.cashier.user.fullName } : null,
        allocations: payment.allocations.map((row) => ({ saleId: row.saleId, amount: row.amount.toString() }))
      },
      currentOutstanding: currentOutstanding.toFixed(2),
      availableAdvance: availableAdvance.toFixed(2)
    };
  }

  async getReceiptPdf(tenantId: string, userId: string, paymentId: string) {
    const receipt = await this.getReceipt(tenantId, userId, paymentId);
    const pdf = buildCustomerPaymentReceiptPdf({
      businessName: receipt.businessName,
      receiptNumber: receipt.receiptNumber,
      customerName: receipt.payment.customer.name,
      customerMobile: receipt.payment.customer.mobile,
      amount: receipt.payment.amount,
      paymentMethod: receipt.payment.paymentMethod,
      paymentDate: receipt.payment.paymentDate,
      currentOutstanding: receipt.currentOutstanding,
      availableAdvance: receipt.availableAdvance,
      status: receipt.payment.status,
      receivedBy: receipt.payment.receivedBy,
      notes: receipt.payment.notes
    });
    return { receiptNumber: receipt.receiptNumber, pdf };
  }
}
