import test from "node:test";
import assert from "node:assert/strict";
import { resolveDashboardRange } from "../../src/modules/dashboard/utils/dashboard-period";

test("dashboard period: TODAY uses Asia/Kolkata midnight boundaries", () => {
  const range = resolveDashboardRange({ period: "TODAY", now: new Date("2026-08-16T00:30:00.000Z") });
  assert.equal(range.dateFrom, "2026-08-16");
  assert.equal(range.dateTo, "2026-08-16");
  assert.equal(range.from.toISOString(), "2026-08-15T18:30:00.000Z");
  assert.equal(range.toExclusive.toISOString(), "2026-08-16T18:30:00.000Z");
  assert.equal(range.comparisonDateFrom, "2026-08-15");
  assert.equal(range.comparisonDateTo, "2026-08-15");
});

test("dashboard period: UTC date does not override India business date", () => {
  const range = resolveDashboardRange({ period: "TODAY", now: new Date("2026-08-15T18:29:59.000Z") });
  assert.equal(range.dateFrom, "2026-08-15");
  assert.equal(range.from.toISOString(), "2026-08-14T18:30:00.000Z");
  assert.equal(range.toExclusive.toISOString(), "2026-08-15T18:30:00.000Z");
});

test("dashboard period: CUSTOM includes the complete local end date", () => {
  const range = resolveDashboardRange({ period: "CUSTOM", dateFrom: "2026-08-01", dateTo: "2026-08-03" });
  assert.equal(range.from.toISOString(), "2026-07-31T18:30:00.000Z");
  assert.equal(range.toExclusive.toISOString(), "2026-08-03T18:30:00.000Z");
  assert.equal(range.dateFrom, "2026-08-01");
  assert.equal(range.dateTo, "2026-08-03");
});

test("dashboard period: invalid and excessive custom ranges are rejected", () => {
  assert.throws(() => resolveDashboardRange({ period: "CUSTOM", dateFrom: "2026-08-10", dateTo: "2026-08-01" }), /dateFrom cannot be after dateTo/);
  assert.throws(() => resolveDashboardRange({ period: "CUSTOM", dateFrom: "2025-01-01", dateTo: "2026-12-31" }), /cannot exceed 366 days/);
  assert.throws(() => resolveDashboardRange({ period: "CUSTOM", dateFrom: "2026-02-30", dateTo: "2026-03-01" }), /invalid/);
});
