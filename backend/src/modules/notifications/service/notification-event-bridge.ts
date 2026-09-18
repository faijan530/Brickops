import { NotificationsService } from "./notifications.service";

type AuditEvent = {
  tenantId?: string;
  userId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  oldValue?: unknown;
  newValue?: unknown;
};

type Policy = {
  category: "OPERATIONS" | "INVENTORY" | "SALES" | "FINANCE" | "PEOPLE" | "SYSTEM";
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT";
  roles: string[];
  title: string;
  webBase?: string;
  mobileBase?: string;
};

const notificationService = new NotificationsService();

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function plantIdOf(event: AuditEvent) {
  const next = record(event.newValue);
  const previous = record(event.oldValue);
  const value = next.plantId ?? previous.plantId;
  return typeof value === "string" ? value : undefined;
}

function humanize(value: string) {
  return value.toLowerCase().replace(/[_-]+/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

function policyFor(event: AuditEvent): Policy | null {
  const action = event.action.toUpperCase();
  const entity = event.entityType.toUpperCase();
  const key = `${action} ${entity}`;

  if (key.includes("SUBSCRIPTION") && /(PAST_DUE|SUSPEND|EXPIRE|GRACE)/.test(key)) {
    return { category: "SYSTEM", priority: "URGENT", roles: ["Owner"], title: "Subscription needs attention", webBase: "/dashboard/subscription", mobileBase: "/subscription" };
  }
  if (key.includes("SALE") && /(CANCEL|REVERSE)/.test(key)) {
    return { category: "SALES", priority: "HIGH", roles: ["Owner", "Manager", "Accountant"], title: "Sale cancelled or reversed", webBase: "/dashboard/sales", mobileBase: "/sales" };
  }
  if (key.includes("SALE") && /(CREATE|CREATED|COMPLETE|RECORDED)/.test(key)) {
    return { category: "SALES", priority: "NORMAL", roles: ["Owner", "Manager", "Accountant"], title: "New sale recorded", webBase: "/dashboard/sales", mobileBase: "/sales" };
  }
  if (key.includes("CUSTOMER_PAYMENT") && /(REVERSE|CANCEL)/.test(key)) {
    return { category: "FINANCE", priority: "HIGH", roles: ["Owner", "Manager", "Accountant"], title: "Customer payment reversed", webBase: "/dashboard/customers", mobileBase: "/customers" };
  }
  if (key.includes("CUSTOMER_PAYMENT") && /(CREATE|RECEIV|RECORDED|PAYMENT)/.test(key)) {
    return { category: "FINANCE", priority: "NORMAL", roles: ["Owner", "Manager", "Accountant"], title: "Customer payment received", webBase: "/dashboard/customers", mobileBase: "/customers" };
  }
  if (key.includes("VENDOR_PAYMENT") && /(REVERSE|CANCEL)/.test(key)) {
    return { category: "FINANCE", priority: "HIGH", roles: ["Owner", "Manager", "Accountant"], title: "Vendor payment reversed", webBase: "/dashboard/vendors", mobileBase: "/vendors" };
  }
  if (key.includes("VENDOR_PAYMENT") && /(CREATE|PAID|RECORDED|PAYMENT)/.test(key)) {
    return { category: "FINANCE", priority: "NORMAL", roles: ["Owner", "Manager", "Accountant"], title: "Vendor payment recorded", webBase: "/dashboard/vendors", mobileBase: "/vendors" };
  }
  if (key.includes("EXPENSE") && /(CANCEL|REVERSE)/.test(key)) {
    return { category: "FINANCE", priority: "HIGH", roles: ["Owner", "Manager", "Accountant"], title: "Expense cancelled or reversed", webBase: "/dashboard/expenses", mobileBase: "/expenses" };
  }
  if (key.includes("EXPENSE") && /(CREATE|CREATED|RECORDED)/.test(key)) {
    return { category: "FINANCE", priority: "NORMAL", roles: ["Owner", "Manager", "Accountant"], title: "Expense recorded", webBase: "/dashboard/expenses", mobileBase: "/expenses" };
  }
  if (/(MATERIAL_ADJUST|STOCK_ADJUST|INVENTORY_ADJUST)/.test(key)) {
    return { category: "INVENTORY", priority: "HIGH", roles: ["Owner", "Manager", "Supervisor"], title: "Inventory adjusted", webBase: "/dashboard/inventory", mobileBase: "/inventory" };
  }
  if (/(MATERIAL_PURCHASE|PURCHASE_CREATED|PURCHASE_RECORDED)/.test(key)) {
    return { category: "INVENTORY", priority: "NORMAL", roles: ["Owner", "Manager", "Supervisor", "Accountant"], title: "Material purchase recorded", webBase: "/dashboard/inventory/purchases", mobileBase: "/inventory/purchase" };
  }
  if (key.includes("DAMAGE") && /(CREATE|RECORDED|ENTRY)/.test(key)) {
    return { category: "OPERATIONS", priority: "HIGH", roles: ["Owner", "Manager", "Supervisor"], title: "Damage recorded", webBase: "/dashboard/production", mobileBase: "/production" };
  }
  if (key.includes("PRODUCTION") && /(OVERRIDE|MANUAL_CONSUMPTION)/.test(key)) {
    return { category: "OPERATIONS", priority: "HIGH", roles: ["Owner", "Manager"], title: "Production consumption overridden", webBase: "/dashboard/production", mobileBase: "/production" };
  }
  if (key.includes("PRODUCTION") && /(CREATE|CREATED|RECORDED)/.test(key)) {
    return { category: "OPERATIONS", priority: "LOW", roles: ["Owner", "Manager", "Supervisor"], title: "Production recorded", webBase: "/dashboard/production", mobileBase: "/production" };
  }
  if (key.includes("CASH_HANDOVER") && /(CREATE|CONFIRM|RECEIV|HANDOVER)/.test(key)) {
    return { category: "FINANCE", priority: "HIGH", roles: ["Owner", "Manager", "Accountant"], title: "Cash handover updated", webBase: "/dashboard/cashiers", mobileBase: "/cashiers" };
  }
  if (/(STAFF|USER)/.test(key) && /(CREATE|INVITE|STATUS|DEACTIVATE|ROLE)/.test(key)) {
    return { category: "PEOPLE", priority: "HIGH", roles: ["Owner", "Manager"], title: "Staff access changed", webBase: "/dashboard/staff", mobileBase: "/more" };
  }
  return null;
}

export async function publishNotificationFromAudit(event: AuditEvent) {
  if (!event.tenantId || event.action.startsWith("NOTIFICATION_")) return null;
  const policy = policyFor(event);
  if (!policy) return null;

  const referenceId = event.entityId;
  const webPath = policy.webBase && referenceId && ["SALE", "CUSTOMER", "VENDOR", "EXPENSE"].includes(event.entityType.toUpperCase())
    ? `${policy.webBase}/${referenceId}`
    : policy.webBase;
  const mobilePath = policy.mobileBase && referenceId && ["SALE", "CUSTOMER", "VENDOR", "EXPENSE"].includes(event.entityType.toUpperCase())
    ? `${policy.mobileBase}/${referenceId}`
    : policy.mobileBase;

  return notificationService.publish({
    tenantId: event.tenantId,
    actorUserId: event.userId,
    plantId: plantIdOf(event),
    eventType: event.action,
    category: policy.category,
    priority: policy.priority,
    roleNames: policy.roles,
    title: policy.title,
    message: `${humanize(event.action)}${event.entityType ? ` • ${humanize(event.entityType)}` : ""}`,
    referenceType: event.entityType,
    referenceId,
    webPath,
    mobilePath,
    metadata: { action: event.action },
    includeActor: false
  });
}
