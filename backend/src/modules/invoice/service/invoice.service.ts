import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { buildInvoicePdf } from "./invoice-pdf";

export class InvoiceService {
  async getInvoice(tenantId: string, saleId: string) {
    const sale = await prisma.sale.findFirst({ where: { tenantId, id: saleId }, include: { customer: true, items: { include: { brickSize: true } } } });
    if (!sale) throw new AppError("Sale not found", 404, "SALE_NOT_FOUND");
    if (!sale.invoiceNumber) throw new AppError("Invoice not yet generated", 400, "INVOICE_NOT_GENERATED");
    return sale;
  }

  async getInvoicePdf(tenantId: string, saleId: string) {
    const sale = await this.getInvoice(tenantId, saleId);
    return buildInvoicePdf({
      companyName: "BrickOps",
      invoiceNumber: sale.invoiceNumber!,
      customerName: sale.customer.name,
      salesDate: sale.salesDate.toISOString(),
      items: sale.items.map((row) => ({ name: row.brickSize.name, quantity: row.quantity.toString(), rate: row.rate.toString(), amount: row.amount.toString() })),
      subtotal: sale.subtotalAmount.toString(),
      gstAmount: sale.gstAmount.toString(),
      total: sale.totalAmount.toString(),
      paid: sale.paidAmount.toString(),
      due: sale.dueAmount.toString()
    });
  }
}
