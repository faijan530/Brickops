import type { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { buildBillingDocumentPdf } from "../service/billing-document-pdf";
import { BillingCheckoutAccessService } from "../service/billing-checkout-access.service";
import { BillingPaymentRecoveryService } from "../service/billing-payment-recovery.service";
import { BillingService } from "../service/billing.service";

export class BillingController {
  private readonly service = new BillingService();
  private readonly checkoutAccess = new BillingCheckoutAccessService();
  private readonly recoveryService = new BillingPaymentRecoveryService();

  getBillingAccount = async (req: Request, res: Response) => { successResponse(res, "Billing account fetched", await this.service.getBillingAccount(req.auth!.tenantId)); };
  updateBillingAccount = async (req: Request, res: Response) => { successResponse(res, "Billing account updated", await this.service.updateBillingAccount(req.auth!.tenantId, req.body)); };
  createCheckout = async (req: Request, res: Response) => {
    await this.checkoutAccess.assertDirectCheckoutAllowed(req.auth!.tenantId, req.body.planCode);
    successResponse(res, "Checkout created", await this.service.createCheckout(req.auth!.tenantId, req.body), 201);
  };
  getCheckout = async (req: Request, res: Response) => { successResponse(res, "Checkout fetched", await this.service.getCheckout(req.auth!.tenantId, String(req.params.checkoutId))); };
  confirmCheckout = async (req: Request, res: Response) => { successResponse(res, "Checkout confirmed", await this.service.confirmCheckout(req.auth!.tenantId, String(req.params.checkoutId), req.body)); };

  startPaymentRecovery = async (req: Request, res: Response) => {
    successResponse(res, "Payment recovery prepared", await this.recoveryService.start(req.auth!.tenantId, req.body.idempotencyKey));
  };
  confirmPaymentRecovery = async (req: Request, res: Response) => {
    successResponse(res, "Payment recovery verified", await this.recoveryService.confirm(req.auth!.tenantId, req.body));
  };
  reconcilePaymentRecovery = async (req: Request, res: Response) => {
    successResponse(res, "Billing status reconciled", await this.recoveryService.reconcileNow(req.auth!.tenantId));
  };

  listInvoices = async (req: Request, res: Response) => { successResponse(res, "Subscription invoices fetched", await this.service.listInvoices(req.auth!.tenantId)); };
  getInvoice = async (req: Request, res: Response) => { successResponse(res, "Subscription invoice fetched", await this.service.getInvoice(req.auth!.tenantId, String(req.params.invoiceId))); };
  getInvoicePdf = async (req: Request, res: Response) => {
    const invoice = await this.service.getInvoice(req.auth!.tenantId, String(req.params.invoiceId)) as Record<string, any>;
    const supplier = asRecord(invoice.supplierSnapshot); const recipient = asRecord(invoice.recipientSnapshot);
    const pdf = buildBillingDocumentPdf({ title: "Subscription Invoice", reference: `Invoice ${text(invoice.invoiceNumber)}`, subtitle: `Status: ${text(invoice.status)}`, lines: [
      { label: "Issued", value: formatDate(invoice.issuedAt) }, { label: "Billing period", value: `${formatDate(invoice.periodStart)} to ${formatDate(invoice.periodEnd)}` },
      { label: "Billing name", value: text(recipient.billingName) }, { label: "GSTIN", value: text(recipient.gstin, "Not provided") },
      { label: "Subtotal", value: money(invoice.subtotal, invoice.currency) }, { label: "CGST", value: money(invoice.cgstAmount, invoice.currency) },
      { label: "SGST", value: money(invoice.sgstAmount, invoice.currency) }, { label: "IGST", value: money(invoice.igstAmount, invoice.currency) },
      { label: "Total tax", value: money(invoice.totalTax, invoice.currency) }, { label: "Total", value: money(invoice.totalAmount, invoice.currency) },
      { label: "Seller", value: text(supplier.legalName, "JASIQ Labs Private Limited") }
    ], footer: "Generated from the immutable BrickOps subscription billing snapshot." });
    res.setHeader("Content-Type", "application/pdf"); res.setHeader("Content-Disposition", `attachment; filename="${safeFileName(text(invoice.invoiceNumber, "subscription-invoice"))}.pdf"`); res.status(200).send(pdf);
  };
  listPayments = async (req: Request, res: Response) => { successResponse(res, "Subscription payments fetched", await this.service.listPayments(req.auth!.tenantId)); };
  getReceipt = async (req: Request, res: Response) => { successResponse(res, "Payment receipt fetched", await this.service.getReceipt(req.auth!.tenantId, String(req.params.receiptId))); };
  getReceiptPdf = async (req: Request, res: Response) => {
    const receipt = await this.service.getReceipt(req.auth!.tenantId, String(req.params.receiptId)) as Record<string, any>;
    const supplier = asRecord(receipt.supplierSnapshot); const recipient = asRecord(receipt.recipientSnapshot);
    const pdf = buildBillingDocumentPdf({ title: "Subscription Payment Receipt", reference: `Receipt ${text(receipt.receiptNumber)}`, subtitle: `Paid: ${formatDate(receipt.paidAt)}`, lines: [
      { label: "Billing name", value: text(recipient.billingName) }, { label: "Amount received", value: money(receipt.amount, receipt.currency) },
      { label: "Payment method", value: text(receipt.paymentMethod, "Provider payment") }, { label: "Provider", value: text(receipt.provider) },
      { label: "Provider payment reference", value: text(receipt.providerPaymentId) }, { label: "Seller", value: text(supplier.legalName, "JASIQ Labs Private Limited") }
    ], footer: "This receipt confirms payment. Refer to the subscription invoice for tax-document details." });
    res.setHeader("Content-Type", "application/pdf"); res.setHeader("Content-Disposition", `attachment; filename="${safeFileName(text(receipt.receiptNumber, "payment-receipt"))}.pdf"`); res.status(200).send(pdf);
  };
}

function asRecord(value: unknown): Record<string, unknown> { return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {}; }
function text(value: unknown, fallback = "—") { if (value === null || value === undefined || value === "") return fallback; return String(value); }
function formatDate(value: unknown) { if (!value) return "—"; const date = value instanceof Date ? value : new Date(String(value)); return Number.isNaN(date.getTime()) ? "—" : date.toISOString().slice(0, 10); }
function money(value: unknown, currency: unknown) { const amount = Number(value ?? 0); return `${text(currency, "INR")} ${Number.isFinite(amount) ? amount.toFixed(2) : "0.00"}`; }
function safeFileName(value: string) { return value.replace(/[^a-z0-9._-]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 100) || "billing-document"; }
