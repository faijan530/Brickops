export const FEATURE_DEFINITIONS = {
  PRODUCTION: { publicLabel: "Production Management", status: "LIVE", surfaces: "BOTH" },
  INVENTORY: { publicLabel: "Inventory Management", status: "LIVE", surfaces: "BOTH" },
  MATERIAL_PURCHASE: { publicLabel: "Material Purchase & Ledger", status: "LIVE", surfaces: "BOTH" },
  MATERIAL_RESALE: { publicLabel: "Purchased Material Resale", status: "LIVE", surfaces: "BOTH" },
  SALES_BILLING: { publicLabel: "Sales & Billing", status: "LIVE", surfaces: "BOTH" },
  CUSTOMER_ACCOUNTS: { publicLabel: "Customer Accounts", status: "LIVE", surfaces: "BOTH" },
  VENDOR_ACCOUNTS: { publicLabel: "Vendor Accounts", status: "LIVE", surfaces: "BOTH" },
  LABOUR: { publicLabel: "Labour Management", status: "LIVE", surfaces: "BOTH" },
  EXPENSES: { publicLabel: "Expense Management", status: "LIVE", surfaces: "BOTH" },
  REPORTS_ADVANCED: { publicLabel: "Advanced Reports", status: "LIVE", surfaces: "WEB" },
  EXPORTS: { publicLabel: "Exports", status: "LIVE", surfaces: "WEB" },
  OFFLINE_ANDROID: { publicLabel: "Offline Android", status: "LIVE", surfaces: "ANDROID" },
  NOTIFICATIONS: { publicLabel: "Notifications", status: "PLANNED", surfaces: "BOTH" },
  TRANSPORT: { publicLabel: "Transport", status: "PLANNED", surfaces: "BOTH" },
  ORDERS: { publicLabel: "Orders", status: "PLANNED", surfaces: "BOTH" }
} as const;

export type FeatureCode = keyof typeof FEATURE_DEFINITIONS;

// Historical SaasPlan JSON and route middleware used these camelCase keys. Keep them
// readable during the canonical-code migration, while Plan Policy writes stay canonical.
export const LEGACY_FEATURE_ALIASES = {
  advancedReports: "REPORTS_ADVANCED",
  exports: "EXPORTS",
  offlinePwa: "OFFLINE_ANDROID",
  notifications: "NOTIFICATIONS",
  transport: "TRANSPORT",
  orders: "ORDERS"
} as const satisfies Record<string, FeatureCode>;

export const QUOTA_DEFINITIONS = {
  ACTIVE_PLANTS: { label: "Plants", measurementType: "GAUGE", resetPolicy: "NONE", publicDisplayUnit: "plants", status: "LIVE", requiredFeature: null },
  ACTIVE_USERS: { label: "Users", measurementType: "GAUGE", resetPolicy: "NONE", publicDisplayUnit: "users", status: "LIVE", requiredFeature: null },
  SALES_ENTRIES: { label: "Sales Entries", measurementType: "PERIOD_COUNT", resetPolicy: "CALENDAR_MONTH", publicDisplayUnit: "entries/month", status: "LIVE", requiredFeature: "SALES_BILLING" },
  PRODUCTION_ENTRIES: { label: "Production Entries", measurementType: "PERIOD_COUNT", resetPolicy: "CALENDAR_MONTH", publicDisplayUnit: "entries/month", status: "LIVE", requiredFeature: "PRODUCTION" }
} as const;

export type QuotaCode = keyof typeof QUOTA_DEFINITIONS;
export type QuotaMeasurementType = "GAUGE" | "PERIOD_COUNT";
export type QuotaResetPolicy = "NONE" | "CALENDAR_DAY" | "CALENDAR_MONTH";

export function isFeatureCode(value: string): value is FeatureCode {
  return Object.prototype.hasOwnProperty.call(FEATURE_DEFINITIONS, value);
}

export function isLiveFeatureCode(value: string): value is FeatureCode {
  return isFeatureCode(value) && FEATURE_DEFINITIONS[value].status === "LIVE";
}

export function resolveFeatureCode(value: string): FeatureCode | null {
  if (isFeatureCode(value)) return value;
  return LEGACY_FEATURE_ALIASES[value as keyof typeof LEGACY_FEATURE_ALIASES] ?? null;
}

export function featureEnabled(features: Record<string, boolean>, requested: string) {
  const code = resolveFeatureCode(requested);
  if (!code || FEATURE_DEFINITIONS[code].status !== "LIVE") return false;
  if (features[code] === true) return true;
  return Object.entries(LEGACY_FEATURE_ALIASES).some(([legacy, canonical]) => canonical === code && features[legacy] === true);
}

export function isQuotaCode(value: string): value is QuotaCode {
  return Object.prototype.hasOwnProperty.call(QUOTA_DEFINITIONS, value);
}

export function canonicalFeatureList(features: Record<string, boolean>) {
  return (Object.keys(FEATURE_DEFINITIONS) as FeatureCode[])
    .filter((code) => FEATURE_DEFINITIONS[code].status === "LIVE" && featureEnabled(features, code))
    .map((code) => ({ code, label: FEATURE_DEFINITIONS[code].publicLabel }));
}
