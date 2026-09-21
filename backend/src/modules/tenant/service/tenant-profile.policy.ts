export const SUPPORTED_TENANT_LOCALES = ["en-IN"] as const;

export type SupportedTenantLocale = (typeof SUPPORTED_TENANT_LOCALES)[number];

export function isSupportedTenantLocale(value: string): value is SupportedTenantLocale {
  return (SUPPORTED_TENANT_LOCALES as readonly string[]).includes(value);
}

export function isSupportedTenantTimezone(value: string) {
  const timezone = value.trim();
  if (!timezone || timezone.length > 100) return false;

  try {
    new Intl.DateTimeFormat("en-IN", { timeZone: timezone }).format(new Date(0));
    return true;
  } catch {
    return false;
  }
}
