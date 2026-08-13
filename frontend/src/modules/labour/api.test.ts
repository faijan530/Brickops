import { describe, it, expect, vi } from "vitest";
import { labourApi } from "./api";
import { apiClient } from "@/services/api/client";

vi.mock("@/services/api/client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn()
  }
}));

describe("Labour API Module", () => {
  it("listLabours calls GET /labour/master with params", async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { success: true, data: { items: [], total: 0 } } });
    const res = await labourApi.listLabours({ page: 1, pageSize: 20, status: "ACTIVE" });
    expect(apiClient.get).toHaveBeenCalledWith("/labour/master", { params: { page: 1, pageSize: 20, status: "ACTIVE" } });
    expect(res.success).toBe(true);
  });

  it("createWorkEntry calls POST /labour/work with data", async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { success: true, data: { entry: {} } } });
    const payload = {
      plantId: "plant-1",
      labourId: "labour-1",
      workDate: "2026-08-13",
      categoryId: "cat-1",
      workType: "FULL_DAY" as const,
      rate: 800,
      calculatedAmount: 800,
      finalAmount: 800
    };
    const res = await labourApi.createWorkEntry(payload);
    expect(apiClient.post).toHaveBeenCalledWith("/labour/work", payload);
    expect(res.success).toBe(true);
  });

  it("createPayment calls POST /labour/payments with data", async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { success: true, data: { payment: {} } } });
    const payload = {
      plantId: "plant-1",
      labourId: "labour-1",
      paymentDate: "2026-08-13",
      amount: 1500,
      paymentMethod: "CASH" as const,
      cashierId: "cashier-1"
    };
    const res = await labourApi.createPayment(payload);
    expect(apiClient.post).toHaveBeenCalledWith("/labour/payments", payload);
    expect(res.success).toBe(true);
  });
});
