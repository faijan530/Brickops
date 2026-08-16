import { beforeEach, describe, expect, it } from "vitest";
import { useAuthStore } from "@/store/auth.store";
import { dashboardAnalyticsScopeKey } from "./store";

const user = {
  id: "11111111-1111-4111-8111-111111111111",
  tenantId: "22222222-2222-4222-8222-222222222222",
  fullName: "Dashboard Owner",
  mobile: "9876543210",
  role: { id: "33333333-3333-4333-8333-333333333333", name: "Owner" }
};

beforeEach(() => {
  useAuthStore.getState().clearAuth();
  useAuthStore.getState().setAuth({
    accessToken: "access",
    refreshToken: "refresh",
    sessionId: "44444444-4444-4444-8444-444444444444",
    user,
    onboarding: { plantSetupCompleted: true, masterSetupCompleted: true, completed: true, nextStep: "COMPLETED" }
  });
});

describe("dashboard analytics offline cache scope", () => {
  it("separates all-plant and plant-specific dashboard views", () => {
    const allPlants = dashboardAnalyticsScopeKey({ period: "TODAY" });
    const plant = dashboardAnalyticsScopeKey({
      plantId: "55555555-5555-4555-8555-555555555555",
      period: "TODAY"
    });
    expect(allPlants).not.toBe(plant);
  });

  it("separates Today, MTD, YTD and custom date ranges", () => {
    const today = dashboardAnalyticsScopeKey({ period: "TODAY" });
    const mtd = dashboardAnalyticsScopeKey({ period: "MTD" });
    const ytd = dashboardAnalyticsScopeKey({ period: "YTD" });
    const customA = dashboardAnalyticsScopeKey({ period: "CUSTOM", dateFrom: "2026-08-01", dateTo: "2026-08-10" });
    const customB = dashboardAnalyticsScopeKey({ period: "CUSTOM", dateFrom: "2026-08-01", dateTo: "2026-08-11" });
    expect(new Set([today, mtd, ytd, customA, customB]).size).toBe(5);
  });

  it("separates dashboard cache between authenticated users", () => {
    const firstUser = dashboardAnalyticsScopeKey({ period: "TODAY" });
    useAuthStore.getState().setAuth({
      accessToken: "access-2",
      refreshToken: "refresh-2",
      sessionId: "66666666-6666-4666-8666-666666666666",
      user: { ...user, id: "77777777-7777-4777-8777-777777777777", mobile: "9876543211" },
      onboarding: { plantSetupCompleted: true, masterSetupCompleted: true, completed: true, nextStep: "COMPLETED" }
    });
    const secondUser = dashboardAnalyticsScopeKey({ period: "TODAY" });
    expect(firstUser).not.toBe(secondUser);
  });
});
