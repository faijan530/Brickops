import { describe, it, expect, vi, beforeEach } from "vitest";
import { labourCategoryApi } from "./api";
import { apiClient } from "@/services/api/client";

vi.mock("@/services/api/client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn()
  }
}));

describe("labourCategoryApi", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("listCategories calls GET /labour-categories with params", async () => {
    (apiClient.get as any).mockResolvedValue({
      data: { success: true, data: { items: [{ id: "cat-1", name: "Tractor Loading", status: "ACTIVE" }], total: 1 } }
    });

    const res = await labourCategoryApi.listCategories({ status: "ACTIVE" });
    expect(apiClient.get).toHaveBeenCalledWith("/labour-categories", { params: { status: "ACTIVE" } });
    expect(res.data.items[0].name).toBe("Tractor Loading");
  });

  it("createCategory calls POST /labour-categories", async () => {
    (apiClient.post as any).mockResolvedValue({
      data: { success: true, data: { id: "cat-1", name: "Challi Work", status: "ACTIVE" } }
    });

    const res = await labourCategoryApi.createCategory({ name: "Challi Work" });
    expect(apiClient.post).toHaveBeenCalledWith("/labour-categories", { name: "Challi Work" });
    expect(res.data.name).toBe("Challi Work");
  });

  it("updateStatus calls PATCH /labour-categories/:id/status", async () => {
    (apiClient.patch as any).mockResolvedValue({
      data: { success: true, data: { id: "cat-1", name: "Challi Work", status: "INACTIVE" } }
    });

    const res = await labourCategoryApi.updateStatus("cat-1", "INACTIVE");
    expect(apiClient.patch).toHaveBeenCalledWith("/labour-categories/cat-1/status", { status: "INACTIVE" });
    expect(res.data.status).toBe("INACTIVE");
  });
});
