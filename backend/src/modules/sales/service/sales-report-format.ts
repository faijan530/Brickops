export function formatSalesReportDate(value?: string) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value));
}

export function formatSalesReportDateTime(value: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Calcutta"
  }).format(value);
}

export function buildSalesReportDateRangeLabel(input: { salesDateFrom?: string; salesDateTo?: string }) {
  if (input.salesDateFrom && input.salesDateTo) return `${formatSalesReportDate(input.salesDateFrom)} - ${formatSalesReportDate(input.salesDateTo)}`;
  if (input.salesDateFrom) return `From ${formatSalesReportDate(input.salesDateFrom)}`;
  if (input.salesDateTo) return `Until ${formatSalesReportDate(input.salesDateTo)}`;
  return "All Dates";
}

export function buildSalesReportFileName(input: { paymentStatus?: "DUE" | "PAID"; salesDateFrom?: string; salesDateTo?: string }) {
  const status = input.paymentStatus ? input.paymentStatus.toLowerCase() : "all";
  const from = input.salesDateFrom ? formatSalesReportDate(input.salesDateFrom).replace(/ /g, "-") : "all-dates";
  const to = input.salesDateTo ? formatSalesReportDate(input.salesDateTo).replace(/ /g, "-") : input.salesDateFrom ? "present" : "all-dates";
  return `brickops-sales-${status}-${from}-to-${to}.pdf`;
}
