import cors from "cors";
import express from "express";
import helmet from "helmet";
import hpp from "hpp";
import { config } from "./core/config";
import { sanitizeRequest } from "./core/security/sanitize";
import { slowApiLogger } from "./core/middleware/slow-api-logger";
import { errorHandler } from "./core/middleware/error-handler";
import { errorLoggerMiddleware } from "./core/middleware/error-logger.middleware";
import { correlationIdMiddleware } from "./core/middleware/correlation-id.middleware";
import { requestLoggerMiddleware } from "./core/middleware/request-logger.middleware";
import { emergencyApiRateLimiter, webhookRateLimiter } from "./core/middleware/rate-limit.middleware";
import { authRoutes } from "./modules/auth/routes/auth.routes";
import { billingWebhookRoutes } from "./modules/billing/routes/billing-webhook.routes";
import { platformAdminAuthRoutes } from "./modules/platform-admin-auth/routes/platform-admin-auth.routes";
import { platformAdminRoutes } from "./modules/platform-admin/routes/platform-admin.routes";
import { saasPlanRoutes } from "./modules/saas-plan/routes/saas-plan.routes";
import { planDefinitionRoutes } from "./modules/saas-plan/routes/plan-definition.routes";
import { subscriptionAdminRoutes } from "./modules/subscription-admin/routes/subscription-admin.routes";
import { subscriptionPaymentRoutes } from "./modules/subscription-payment/routes/subscription-payment.routes";
import { tenantSubscriptionRoutes } from "./modules/subscription/routes/tenant-subscription.routes";
import { tenantUsageRoutes, platformUsageRoutes } from "./modules/usage/routes/usage.routes";
import { publicLeadRoutes } from "./modules/public-lead/routes/public-lead.routes";
import { tenantRoutes } from "./modules/tenant/routes/tenant.routes";
import { plantRoutes } from "./modules/plant/routes/plant.routes";
import { onboardingRoutes } from "./modules/onboarding/routes/onboarding.routes";
import { brickRoutes } from "./modules/brick/routes/brick.routes";
import { unitRoutes } from "./modules/unit/routes/unit.routes";
import { materialRoutes } from "./modules/material/routes/material.routes";
import { productionMasterRoutes } from "./modules/production-master/routes/production-master.routes";
import { productionReportRoutes } from "./modules/production-report/routes/production-report.routes";
import { expenseCategoryRoutes } from "./modules/expense-category/routes/expense-category.routes";
import { labourCategoryRoutes } from "./modules/labour-category/routes/labour-category.routes";
import { expenseRoutes } from "./modules/expense/routes/expense.routes";
import { expenseLedgerRoutes } from "./modules/expense-ledger/routes/expense-ledger.routes";
import { expenseDashboardRoutes } from "./modules/expense-dashboard/routes/expense-dashboard.routes";
import { expenseReportRoutes } from "./modules/expense-report/routes/expense-report.routes";
import { expenseSyncRoutes } from "./modules/expense-sync/routes/expense-sync.routes";
import { customerRoutes } from "./modules/customer/routes/customer.routes";
import { customerLedgerRoutes } from "./modules/customer-ledger/routes/customer-ledger.routes";
import { customerPaymentRoutes } from "./modules/customer-payment/routes/customer-payment.routes";
import { cashierRoutes } from "./modules/cashier/routes/cashier.routes";
import { staffRoutes } from "./modules/staff/routes/staff.routes";
import { customerStatementRoutes } from "./modules/customer-statement/routes/customer-statement.routes";
import { customerSummaryRoutes } from "./modules/customer-summary/routes/customer-summary.routes";
import { customerSyncRoutes } from "./modules/customer-sync/routes/customer-sync.routes";
import { customerCommunicationRoutes } from "./modules/customer-communication/routes/customer-communication.routes";
import { vendorRoutes } from "./modules/vendor/routes/vendor.routes";
import { vendorLedgerRoutes } from "./modules/vendor-ledger/routes/vendor-ledger.routes";
import { vendorPaymentRoutes } from "./modules/vendor-payment/routes/vendor-payment.routes";
import { vendorSummaryRoutes } from "./modules/vendor-summary/routes/vendor-summary.routes";
import { vendorSyncRoutes } from "./modules/vendor-sync/routes/vendor-sync.routes";
import { masterSyncRoutes } from "./modules/master-sync/routes/master-sync.routes";
import { materialPurchaseRoutes } from "./modules/material-purchase/routes/material-purchase.routes";
import { materialStockRoutes } from "./modules/material-stock/routes/material-stock.routes";
import { materialLedgerRoutes } from "./modules/material-ledger/routes/material-ledger.routes";
import { materialAdjustmentRoutes } from "./modules/material-adjustment/routes/material-adjustment.routes";
import { lowStockRoutes } from "./modules/low-stock/routes/low-stock.routes";
import { inventorySyncRoutes } from "./modules/inventory-sync/routes/inventory-sync.routes";
import { productionRoutes } from "./modules/production/routes/production.routes";
import { finishedStockRoutes } from "./modules/finished-stock/routes/finished-stock.routes";
import { productionLedgerRoutes } from "./modules/production-ledger/routes/production-ledger.routes";
import { labourRoutes } from "./modules/labour/routes/labour.routes";
import { damageEntryRoutes } from "./modules/damage-entry/routes/damage-entry.routes";
import { productionDashboardRoutes } from "./modules/production-dashboard/routes/production-dashboard.routes";
import { productionRecipeRoutes } from "./modules/production-recipe/routes/production-recipe.routes";
import { autoConsumptionRoutes } from "./modules/auto-consumption/routes/auto-consumption.routes";
import { salesRoutes } from "./modules/sales/routes/sales.routes";
import { invoiceRoutes } from "./modules/invoice/routes/invoice.routes";
import { salesLedgerRoutes } from "./modules/sales-ledger/routes/sales-ledger.routes";
import { dashboardRoutes } from "./modules/dashboard/routes/dashboard.routes";
import { reportsRoutes } from "./modules/reports/routes/reports.routes";
import { alertsRoutes } from "./modules/alerts/routes/alerts.routes";
import { notificationsRoutes } from "./modules/notifications/routes/notifications.routes";
import { activityRoutes } from "./modules/activity/routes/activity.routes";
import { exportsRoutes } from "./modules/exports/routes/exports.routes";
import { dashboardSyncRoutes } from "./modules/dashboard-sync/routes/dashboard-sync.routes";
import { advanceSettlementRoutes } from "./modules/advance-settlement/routes/advance-settlement.routes";
import { successResponse } from "./shared/utils/api-response";

const app = express();

if (config.TRUST_PROXY_HOPS > 0) {
  app.set("trust proxy", config.TRUST_PROXY_HOPS);
}

app.use(helmet());
const corsOrigin = config.CORS_ORIGIN.includes(",")
  ? config.CORS_ORIGIN.split(",").map((item) => item.trim()).filter(Boolean)
  : config.CORS_ORIGIN;

app.use(
  cors({
    origin: corsOrigin,
    credentials: true
  })
);

app.use(correlationIdMiddleware);
app.use(slowApiLogger);
app.use(requestLoggerMiddleware);

app.get("/health", (_req, res) => successResponse(res, "OK", { status: "healthy" }));

app.use("/api/v1/webhooks", webhookRateLimiter, billingWebhookRoutes);
app.use(emergencyApiRateLimiter);

app.use(express.json({ limit: "1mb" }));
app.use(hpp());
app.use(sanitizeRequest);

app.use("/api/v1/auth", authRoutes);

app.use("/api/v1/platform-admin/auth", platformAdminAuthRoutes);
app.use("/api/v1/platform-admin/plans", planDefinitionRoutes);
app.use("/api/v1/platform-admin/plans", saasPlanRoutes);
app.use("/api/v1/platform-admin/usage", platformUsageRoutes);
app.use("/api/v1/platform/usage", platformUsageRoutes);
app.use("/api/v1/platform-admin/tenants/:tenantId/subscription", subscriptionAdminRoutes);
app.use("/api/v1/platform-admin/tenants/:tenantId/payments", subscriptionPaymentRoutes);
app.use("/api/v1/platform-admin", platformAdminRoutes);

app.use("/api/v1/public", publicLeadRoutes);
app.use("/api/v1/subscription", tenantSubscriptionRoutes);
app.use("/api/v1/usage", tenantUsageRoutes);

app.use("/api/v1/tenants", tenantRoutes);
app.use("/api/v1/plants", plantRoutes);
app.use("/api/v1/onboarding", onboardingRoutes);
app.use("/api/v1/bricks", brickRoutes);
app.use("/api/v1/units", unitRoutes);
app.use("/api/v1/materials", materialRoutes);
app.use("/api/v1/production-masters", productionMasterRoutes);
app.use("/api/v1/production-reports", productionReportRoutes);
app.use("/api/v1/expense-categories", expenseCategoryRoutes);
app.use("/api/v1/expense-category", expenseCategoryRoutes);
app.use("/api/v1/expenses", expenseRoutes);
app.use("/api/v1/expense-ledger", expenseLedgerRoutes);
app.use("/api/v1/expense-dashboard", expenseDashboardRoutes);
app.use("/api/v1/expense-reports", expenseReportRoutes);
app.use("/api/v1/expense-sync", expenseSyncRoutes);
app.use("/api/v1/customers", customerRoutes);
app.use("/api/v1/customer-ledger", customerLedgerRoutes);
app.use("/api/v1/customer-payments", customerPaymentRoutes);
app.use("/api/v1/cashiers", cashierRoutes);
app.use("/api/v1/staff", staffRoutes);
app.use("/api/v1/customer-summary", customerSummaryRoutes);
app.use("/api/v1/customer-sync", customerSyncRoutes);
app.use("/api/v1/customer-statements", customerStatementRoutes);
app.use("/api/v1/customer-communications", customerCommunicationRoutes);
app.use("/api/v1/vendors", vendorRoutes);
app.use("/api/v1/vendor-ledger", vendorLedgerRoutes);
app.use("/api/v1/vendor-payments", vendorPaymentRoutes);
app.use("/api/v1/vendor-summary", vendorSummaryRoutes);
app.use("/api/v1/vendor-sync", vendorSyncRoutes);
app.use("/api/v1/master-sync", masterSyncRoutes);
app.use("/api/v1/material-purchases", materialPurchaseRoutes);
app.use("/api/v1/material-stock", materialStockRoutes);
app.use("/api/v1/material-ledger", materialLedgerRoutes);
app.use("/api/v1/material-adjustments", materialAdjustmentRoutes);
app.use("/api/v1/low-stock-alerts", lowStockRoutes);
app.use("/api/v1/inventory-sync", inventorySyncRoutes);
app.use("/api/v1/productions", productionRoutes);
app.use("/api/v1/finished-stock", finishedStockRoutes);
app.use("/api/v1/production-ledger", productionLedgerRoutes);
app.use("/api/v1/labour-entries", labourRoutes);
app.use("/api/v1/labour-categories", labourCategoryRoutes);
app.use("/api/v1/labour-category", labourCategoryRoutes);
app.use("/api/v1/labour", labourRoutes);
app.use("/api/v1/damaged-bricks", damageEntryRoutes);
app.use("/api/v1/production-dashboard", productionDashboardRoutes);
app.use("/api/v1/production-recipes", productionRecipeRoutes);
app.use("/api/v1/auto-consumption", autoConsumptionRoutes);
app.use("/api/v1/sales", salesRoutes);
app.use("/api/v1/invoices", invoiceRoutes);
app.use("/api/v1/sales-ledger", salesLedgerRoutes);
app.use("/api/v1/dashboard", dashboardRoutes);
app.use("/api/v1/activity", activityRoutes);
app.use("/api/v1/reports", reportsRoutes);
app.use("/api/v1/reports/export", exportsRoutes);
app.use("/api/v1/alerts", alertsRoutes);
app.use("/api/v1/notifications", notificationsRoutes);
app.use("/api/v1/dashboard-sync", dashboardSyncRoutes);
app.use("/api/v1/advance-settlements", advanceSettlementRoutes);

app.use(errorLoggerMiddleware);
app.use(errorHandler);

export { app };
