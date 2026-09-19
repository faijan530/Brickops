import { createHash } from "node:crypto";
import { logger } from "../../../core/logger";
import { enqueueNotificationIntent } from "./notification-outbox-event";
import { requestNotificationWorkerRun } from "./notification-workers";
import type { PublishNotificationInput } from "./notifications.service";

function boundedIdentity(value: string, max: number) {
  if (value.length <= max) return value;
  return `sha256:${createHash("sha256").update(value).digest("hex")}`;
}

async function safePublish(input: PublishNotificationInput) {
  try {
    const logicalKey = input.dedupeKey
      ?? [input.eventType, input.referenceType, input.referenceId].filter(Boolean).join(":")
      ?? input.eventType;
    const aggregateIdentity = input.referenceId ?? boundedIdentity(logicalKey || input.eventType, 160);
    const outboxDedupeKey = boundedIdentity(`NOTIFY:${logicalKey || input.eventType}`, 200);

    await enqueueNotificationIntent({
      notification: input,
      eventCode: input.eventType,
      aggregateType: input.referenceType ?? input.category,
      aggregateId: aggregateIdentity,
      dedupeKey: outboxDedupeKey
    });
    requestNotificationWorkerRun();
  } catch (error) {
    logger.warn({
      tenantId: input.tenantId,
      eventType: input.eventType,
      errorName: error instanceof Error ? error.name : "UnknownError"
    }, "business notification outbox enqueue failed");
  }
}

export const businessNotificationHooks = {
  saleCreated: (input: { tenantId: string; actorUserId: string; plantId: string; saleId: string; invoiceNumber?: string | null; totalAmount?: unknown }) => safePublish({
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    plantId: input.plantId,
    eventType: "SALE_CREATED",
    category: "SALES",
    title: "New sale recorded",
    message: input.invoiceNumber ? `Invoice ${input.invoiceNumber} was recorded.` : "A new sale was recorded.",
    priority: "NORMAL",
    roleNames: ["Owner", "Manager", "Accountant"],
    referenceType: "SALE",
    referenceId: input.saleId,
    webPath: `/dashboard/sales/${input.saleId}`,
    mobilePath: `/sales/${input.saleId}`,
    metadata: { invoiceNumber: input.invoiceNumber, totalAmount: input.totalAmount == null ? undefined : String(input.totalAmount) },
    dedupeKey: `SALE_CREATED:${input.saleId}`
  }),

  saleCancelled: (input: { tenantId: string; actorUserId: string; plantId: string; saleId: string; invoiceNumber?: string | null }) => safePublish({
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    plantId: input.plantId,
    eventType: "SALE_CANCELLED",
    category: "SALES",
    title: "Sale cancelled",
    message: input.invoiceNumber ? `Invoice ${input.invoiceNumber} was cancelled and financial/stock entries were reversed.` : "A sale was cancelled and its financial/stock entries were reversed.",
    priority: "HIGH",
    roleNames: ["Owner", "Manager", "Accountant"],
    referenceType: "SALE",
    referenceId: input.saleId,
    webPath: `/dashboard/sales/${input.saleId}`,
    mobilePath: `/sales/${input.saleId}`,
    dedupeKey: `SALE_CANCELLED:${input.saleId}`
  }),

  customerPaymentRecorded: (input: { tenantId: string; actorUserId: string; customerId: string; paymentId?: string; amount: number }) => safePublish({
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    eventType: "CUSTOMER_PAYMENT_RECORDED",
    category: "FINANCE",
    title: "Customer payment received",
    message: `Customer payment of ₹${input.amount.toLocaleString("en-IN")} was recorded.`,
    priority: "NORMAL",
    roleNames: ["Owner", "Manager", "Accountant"],
    referenceType: "CUSTOMER",
    referenceId: input.customerId,
    webPath: `/dashboard/customers/${input.customerId}`,
    mobilePath: `/customers/${input.customerId}`,
    metadata: { paymentId: input.paymentId, amount: input.amount },
    dedupeKey: input.paymentId ? `CUSTOMER_PAYMENT_RECORDED:${input.paymentId}` : undefined
  }),

  customerPaymentReversed: (input: { tenantId: string; actorUserId: string; customerId: string; paymentId: string }) => safePublish({
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    eventType: "CUSTOMER_PAYMENT_REVERSED",
    category: "FINANCE",
    title: "Customer payment reversed",
    message: "A customer payment was reversed. Review the customer balance and linked allocations.",
    priority: "HIGH",
    roleNames: ["Owner", "Manager", "Accountant"],
    referenceType: "CUSTOMER",
    referenceId: input.customerId,
    webPath: `/dashboard/customers/${input.customerId}`,
    mobilePath: `/customers/${input.customerId}`,
    metadata: { paymentId: input.paymentId },
    dedupeKey: `CUSTOMER_PAYMENT_REVERSED:${input.paymentId}`
  }),

  vendorPaymentRecorded: (input: { tenantId: string; actorUserId: string; vendorId: string; paymentId?: string; plantId?: string; amount: number }) => safePublish({
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    plantId: input.plantId,
    eventType: "VENDOR_PAYMENT_RECORDED",
    category: "FINANCE",
    title: "Vendor payment recorded",
    message: `Vendor payment of ₹${input.amount.toLocaleString("en-IN")} was recorded.`,
    priority: "NORMAL",
    roleNames: ["Owner", "Manager", "Accountant"],
    referenceType: "VENDOR",
    referenceId: input.vendorId,
    webPath: `/dashboard/vendors/${input.vendorId}`,
    mobilePath: `/vendors/${input.vendorId}`,
    metadata: { paymentId: input.paymentId, amount: input.amount },
    dedupeKey: input.paymentId ? `VENDOR_PAYMENT_RECORDED:${input.paymentId}` : undefined
  }),

  vendorPaymentReversed: (input: { tenantId: string; actorUserId: string; vendorId: string; paymentId: string; plantId?: string }) => safePublish({
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    plantId: input.plantId,
    eventType: "VENDOR_PAYMENT_REVERSED",
    category: "FINANCE",
    title: "Vendor payment reversed",
    message: "A vendor payment was reversed. Review the vendor payable and linked purchase.",
    priority: "HIGH",
    roleNames: ["Owner", "Manager", "Accountant"],
    referenceType: "VENDOR",
    referenceId: input.vendorId,
    webPath: `/dashboard/vendors/${input.vendorId}`,
    mobilePath: `/vendors/${input.vendorId}`,
    metadata: { paymentId: input.paymentId },
    dedupeKey: `VENDOR_PAYMENT_REVERSED:${input.paymentId}`
  }),

  materialPurchaseRecorded: (input: { tenantId: string; actorUserId: string; plantId: string; purchaseId: string; totalAmount?: unknown }) => safePublish({
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    plantId: input.plantId,
    eventType: "MATERIAL_PURCHASE_RECORDED",
    category: "INVENTORY",
    title: "Material purchase recorded",
    message: "A material purchase was recorded and stock/payables were updated.",
    priority: "NORMAL",
    roleNames: ["Owner", "Manager", "Supervisor", "Accountant"],
    referenceType: "MATERIAL_PURCHASE",
    referenceId: input.purchaseId,
    webPath: "/dashboard/inventory",
    mobilePath: "/inventory",
    metadata: { totalAmount: input.totalAmount == null ? undefined : String(input.totalAmount) },
    dedupeKey: `MATERIAL_PURCHASE_RECORDED:${input.purchaseId}`
  }),

  materialPurchaseDeleted: (input: { tenantId: string; actorUserId: string; plantId: string; purchaseId: string; reason?: string }) => safePublish({
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    plantId: input.plantId,
    eventType: "MATERIAL_PURCHASE_DELETED",
    category: "INVENTORY",
    title: "Material purchase reversed",
    message: input.reason
      ? `A material purchase was deleted and stock/payables were reversed. Reason: ${input.reason}`
      : "A material purchase was deleted and stock/payables were reversed.",
    priority: "HIGH",
    roleNames: ["Owner", "Manager", "Supervisor", "Accountant"],
    referenceType: "MATERIAL_PURCHASE",
    referenceId: input.purchaseId,
    webPath: "/dashboard/inventory",
    mobilePath: "/inventory",
    dedupeKey: `MATERIAL_PURCHASE_DELETED:${input.purchaseId}`
  }),

  inventoryAdjustmentRecorded: (input: { tenantId: string; actorUserId: string; plantId: string; adjustmentId: string; materialId: string; adjustmentType: "INCREMENT" | "DECREMENT"; quantity: number; reason?: string }) => safePublish({
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    plantId: input.plantId,
    eventType: "INVENTORY_ADJUSTMENT_RECORDED",
    category: "INVENTORY",
    title: "Inventory adjusted",
    message: `${input.adjustmentType === "INCREMENT" ? "Stock increased" : "Stock decreased"} by ${input.quantity.toLocaleString("en-IN")}${input.reason ? ` — ${input.reason}` : ""}.`,
    priority: "HIGH",
    roleNames: ["Owner", "Manager", "Supervisor"],
    referenceType: "MATERIAL_ADJUSTMENT",
    referenceId: input.adjustmentId,
    webPath: "/dashboard/inventory",
    mobilePath: "/inventory",
    metadata: { materialId: input.materialId, adjustmentType: input.adjustmentType, quantity: input.quantity },
    dedupeKey: `INVENTORY_ADJUSTMENT_RECORDED:${input.adjustmentId}`
  }),

  productionRecorded: (input: { tenantId: string; actorUserId: string; plantId: string; productionId: string; quantity?: unknown }) => safePublish({
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    plantId: input.plantId,
    eventType: "PRODUCTION_RECORDED",
    category: "OPERATIONS",
    title: "Production recorded",
    message: "A production entry was recorded and stock was updated.",
    priority: "LOW",
    roleNames: ["Owner", "Manager", "Supervisor"],
    referenceType: "PRODUCTION",
    referenceId: input.productionId,
    webPath: "/dashboard/production",
    mobilePath: "/production",
    metadata: { quantity: input.quantity == null ? undefined : String(input.quantity) },
    dedupeKey: `PRODUCTION_RECORDED:${input.productionId}`
  }),

  productionReversed: (input: { tenantId: string; actorUserId: string; plantId: string; productionId: string; reason: string }) => safePublish({
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    plantId: input.plantId,
    eventType: "PRODUCTION_REVERSED",
    category: "OPERATIONS",
    title: "Production reversed",
    message: `A production entry was reversed. Reason: ${input.reason}`,
    priority: "HIGH",
    roleNames: ["Owner", "Manager"],
    referenceType: "PRODUCTION",
    referenceId: input.productionId,
    webPath: "/dashboard/production/history",
    mobilePath: "/production/history",
    dedupeKey: `PRODUCTION_REVERSED:${input.productionId}`
  }),

  productionCorrected: (input: { tenantId: string; actorUserId: string; plantId: string; productionId: string; originalProductionId: string }) => safePublish({
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    plantId: input.plantId,
    eventType: "PRODUCTION_CORRECTED",
    category: "OPERATIONS",
    title: "Corrected production recorded",
    message: "A corrected production was posted from a reversed original entry.",
    priority: "NORMAL",
    roleNames: ["Owner", "Manager"],
    referenceType: "PRODUCTION",
    referenceId: input.productionId,
    webPath: "/dashboard/production/history",
    mobilePath: "/production/history",
    metadata: { originalProductionId: input.originalProductionId },
    dedupeKey: `PRODUCTION_CORRECTED:${input.productionId}`
  }),

  productionOverrideRecorded: (input: { tenantId: string; actorUserId: string; plantId: string; productionId: string }) => safePublish({
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    plantId: input.plantId,
    eventType: "PRODUCTION_CONSUMPTION_OVERRIDE",
    category: "OPERATIONS",
    title: "Production material usage overridden",
    message: "Calculated material usage was overridden for a production entry. Review the recorded consumption.",
    priority: "HIGH",
    roleNames: ["Owner", "Manager"],
    referenceType: "PRODUCTION",
    referenceId: input.productionId,
    webPath: "/dashboard/production",
    mobilePath: "/production",
    dedupeKey: `PRODUCTION_CONSUMPTION_OVERRIDE:${input.productionId}`
  }),

  damageRecorded: (input: { tenantId: string; actorUserId: string; plantId: string; damageId: string; quantity?: unknown }) => safePublish({
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    plantId: input.plantId,
    eventType: "DAMAGE_RECORDED",
    category: "OPERATIONS",
    title: "Damaged bricks recorded",
    message: "Damaged bricks were recorded and finished stock was adjusted.",
    priority: "HIGH",
    roleNames: ["Owner", "Manager", "Supervisor"],
    referenceType: "DAMAGE",
    referenceId: input.damageId,
    webPath: "/dashboard/production",
    mobilePath: "/production",
    metadata: { quantity: input.quantity == null ? undefined : String(input.quantity) },
    dedupeKey: `DAMAGE_RECORDED:${input.damageId}`
  }),

  expenseRecorded: (input: { tenantId: string; actorUserId: string; plantId: string; expenseId: string; amount: number }) => safePublish({
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    plantId: input.plantId,
    eventType: "EXPENSE_RECORDED",
    category: "FINANCE",
    title: "Expense recorded",
    message: `Expense of ₹${input.amount.toLocaleString("en-IN")} was recorded.`,
    priority: "NORMAL",
    roleNames: ["Owner", "Manager", "Accountant"],
    referenceType: "EXPENSE",
    referenceId: input.expenseId,
    webPath: "/dashboard/expenses",
    mobilePath: "/expenses",
    dedupeKey: `EXPENSE_RECORDED:${input.expenseId}`
  }),

  expenseCancelled: (input: { tenantId: string; actorUserId: string; plantId: string; expenseId: string }) => safePublish({
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    plantId: input.plantId,
    eventType: "EXPENSE_CANCELLED",
    category: "FINANCE",
    title: "Expense cancelled",
    message: "An expense was cancelled and its financial impact was reversed.",
    priority: "HIGH",
    roleNames: ["Owner", "Manager", "Accountant"],
    referenceType: "EXPENSE",
    referenceId: input.expenseId,
    webPath: "/dashboard/expenses",
    mobilePath: "/expenses",
    dedupeKey: `EXPENSE_CANCELLED:${input.expenseId}`
  }),

  labourPaymentRecorded: (input: { tenantId: string; actorUserId: string; plantId: string; labourId: string; paymentId: string; amount: number }) => safePublish({
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    plantId: input.plantId,
    eventType: "LABOUR_PAYMENT_RECORDED",
    category: "FINANCE",
    title: "Labour payment recorded",
    message: `Labour payment of ₹${input.amount.toLocaleString("en-IN")} was recorded.`,
    priority: "NORMAL",
    roleNames: ["Owner", "Manager", "Accountant"],
    referenceType: "LABOUR",
    referenceId: input.labourId,
    webPath: "/dashboard/labour",
    mobilePath: "/labour",
    metadata: { paymentId: input.paymentId },
    dedupeKey: `LABOUR_PAYMENT_RECORDED:${input.paymentId}`
  }),

  labourPaymentReversed: (input: { tenantId: string; actorUserId: string; plantId: string; labourId: string; paymentId: string }) => safePublish({
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    plantId: input.plantId,
    eventType: "LABOUR_PAYMENT_REVERSED",
    category: "FINANCE",
    title: "Labour payment reversed",
    message: "A labour payment was reversed. Review the labour balance and cashier ledger.",
    priority: "HIGH",
    roleNames: ["Owner", "Manager", "Accountant"],
    referenceType: "LABOUR",
    referenceId: input.labourId,
    webPath: "/dashboard/labour",
    mobilePath: "/labour",
    metadata: { paymentId: input.paymentId },
    dedupeKey: `LABOUR_PAYMENT_REVERSED:${input.paymentId}`
  }),

  cashHandoverRecorded: (input: { tenantId: string; actorUserId: string; plantId: string; handoverId: string; receivedByUserId: string; amount: number }) => safePublish({
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    plantId: input.plantId,
    eventType: "CASH_HANDOVER_RECORDED",
    category: "FINANCE",
    title: "Cash handover recorded",
    message: `Cash handover of ₹${input.amount.toLocaleString("en-IN")} was recorded.`,
    priority: "HIGH",
    roleNames: ["Owner", "Manager", "Accountant"],
    involvedUserIds: [input.receivedByUserId],
    referenceType: "CASH_HANDOVER",
    referenceId: input.handoverId,
    webPath: "/dashboard/cashier",
    mobilePath: "/cashier",
    dedupeKey: `CASH_HANDOVER_RECORDED:${input.handoverId}`
  }),

  staffAccessChanged: (input: { tenantId: string; actorUserId: string; affectedUserId: string; eventId: string; message: string }) => safePublish({
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    eventType: "STAFF_ACCESS_CHANGED",
    category: "PEOPLE",
    title: "Staff access changed",
    message: input.message,
    priority: "HIGH",
    roleNames: ["Owner", "Manager"],
    involvedUserIds: [input.affectedUserId],
    referenceType: "USER",
    referenceId: input.affectedUserId,
    webPath: "/dashboard/staff",
    mobilePath: "/more",
    dedupeKey: `STAFF_ACCESS_CHANGED:${input.eventId}`
  }),

  subscriptionRisk: (input: { tenantId: string; eventId: string; status: string; message: string }) => safePublish({
    tenantId: input.tenantId,
    eventType: `SUBSCRIPTION_${input.status}`,
    category: "SYSTEM",
    title: "Subscription needs attention",
    message: input.message,
    priority: "URGENT",
    roleNames: ["Owner"],
    referenceType: "SUBSCRIPTION",
    webPath: "/dashboard/billing",
    mobilePath: "/more",
    dedupeKey: `SUBSCRIPTION_RISK:${input.eventId}`,
    includeActor: true
  })
};
