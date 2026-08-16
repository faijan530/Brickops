import { AppError } from "../../../core/exceptions/app-error";

export type DashboardPeriod = "TODAY" | "MTD" | "YTD" | "CUSTOM";

export const DASHBOARD_TIMEZONE = "Asia/Kolkata";
export const DASHBOARD_TIMEZONE_OFFSET_MINUTES = 330;
const DAY_MS = 24 * 60 * 60 * 1000;
const OFFSET_MS = DASHBOARD_TIMEZONE_OFFSET_MINUTES * 60 * 1000;
const LOCAL_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export type DashboardRange = {
  period: DashboardPeriod;
  from: Date;
  toExclusive: Date;
  dateFrom: string;
  dateTo: string;
  comparisonFrom: Date;
  comparisonToExclusive: Date;
  comparisonDateFrom: string;
  comparisonDateTo: string;
};

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function shiftedLocalDate(instant: Date) {
  return new Date(instant.getTime() + OFFSET_MS);
}

export function formatDashboardLocalDate(instant: Date) {
  const shifted = shiftedLocalDate(instant);
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`;
}

function localMidnightUtc(year: number, monthIndex: number, day: number) {
  return new Date(Date.UTC(year, monthIndex, day) - OFFSET_MS);
}

export function parseDashboardLocalDate(value: string) {
  const match = LOCAL_DATE_RE.exec(value);
  if (!match) throw new AppError("Date must use YYYY-MM-DD format", 400, "INVALID_DASHBOARD_DATE");

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) {
    throw new AppError("Dashboard date is invalid", 400, "INVALID_DASHBOARD_DATE");
  }
  return localMidnightUtc(year, month - 1, day);
}

function addLocalDays(localMidnight: Date, days: number) {
  return new Date(localMidnight.getTime() + days * DAY_MS);
}

export function resolveDashboardRange(input: {
  period?: DashboardPeriod;
  dateFrom?: string;
  dateTo?: string;
  now?: Date;
}): DashboardRange {
  const period = input.period ?? "TODAY";
  const now = input.now ?? new Date();
  const shifted = shiftedLocalDate(now);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth();
  const day = shifted.getUTCDate();
  const todayStart = localMidnightUtc(year, month, day);
  const tomorrowStart = addLocalDays(todayStart, 1);

  let from: Date;
  let toExclusive: Date;

  if (period === "CUSTOM") {
    if (!input.dateFrom || !input.dateTo) {
      throw new AppError("dateFrom and dateTo are required for CUSTOM period", 400, "DASHBOARD_CUSTOM_RANGE_REQUIRED");
    }
    from = parseDashboardLocalDate(input.dateFrom);
    const toStart = parseDashboardLocalDate(input.dateTo);
    if (from.getTime() > toStart.getTime()) {
      throw new AppError("dateFrom cannot be after dateTo", 400, "DASHBOARD_RANGE_INVALID");
    }
    const inclusiveDays = Math.floor((toStart.getTime() - from.getTime()) / DAY_MS) + 1;
    if (inclusiveDays > 366) {
      throw new AppError("Dashboard custom range cannot exceed 366 days", 400, "DASHBOARD_RANGE_TOO_LARGE");
    }
    toExclusive = addLocalDays(toStart, 1);
  } else if (period === "MTD") {
    from = localMidnightUtc(year, month, 1);
    toExclusive = tomorrowStart;
  } else if (period === "YTD") {
    from = localMidnightUtc(year, 0, 1);
    toExclusive = tomorrowStart;
  } else {
    from = todayStart;
    toExclusive = tomorrowStart;
  }

  const duration = toExclusive.getTime() - from.getTime();
  const comparisonToExclusive = new Date(from);
  const comparisonFrom = new Date(from.getTime() - duration);

  return {
    period,
    from,
    toExclusive,
    dateFrom: formatDashboardLocalDate(from),
    dateTo: formatDashboardLocalDate(new Date(toExclusive.getTime() - 1)),
    comparisonFrom,
    comparisonToExclusive,
    comparisonDateFrom: formatDashboardLocalDate(comparisonFrom),
    comparisonDateTo: formatDashboardLocalDate(new Date(comparisonToExclusive.getTime() - 1))
  };
}

export function listDashboardLocalDates(range: Pick<DashboardRange, "from" | "toExclusive">) {
  const rows: string[] = [];
  for (let cursor = new Date(range.from); cursor.getTime() < range.toExclusive.getTime(); cursor = addLocalDays(cursor, 1)) {
    rows.push(formatDashboardLocalDate(cursor));
  }
  return rows;
}
