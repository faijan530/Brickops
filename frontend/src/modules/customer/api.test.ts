import { describe, expect, it, vi } from "vitest";
import { apiClient } from "@/services/api/client";
import { downloadCustomerStatementPdf } from "./api";

vi.mock("@/services/api/client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn()
  }
}));

describe("customer statement PDF API", () => {
  it("downloads the server-generated PDF with active date filters and preserves its filename", async () => {
    const blob = new Blob(["pdf"], { type: "application/pdf" });
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: blob,
      headers: {
        "content-disposition": 'attachment; filename="customer-Statement-2026-09-01-to-2026-09-18.pdf"; filename*=UTF-8\'\'%E0%A4%97%E0%A5%8D%E0%A4%B0%E0%A4%BE%E0%A4%B9%E0%A4%95-Statement-2026-09-01-to-2026-09-18.pdf'
      }
    });

    const result = await downloadCustomerStatementPdf("customer-1", {
      dateFrom: "2026-09-01T00:00:00.000Z",
      dateTo: "2026-09-18T23:59:59.999Z"
    });

    expect(apiClient.get).toHaveBeenCalledWith("/customer-statements/customer-1/pdf", {
      params: {
        dateFrom: "2026-09-01T00:00:00.000Z",
        dateTo: "2026-09-18T23:59:59.999Z"
      },
      responseType: "blob"
    });
    expect(result.blob).toBe(blob);
    expect(result.fileName).toBe("ग्राहक-Statement-2026-09-01-to-2026-09-18.pdf");
  });

  it("uses a safe fallback filename if the server omits Content-Disposition", async () => {
    const blob = new Blob(["pdf"], { type: "application/pdf" });
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: blob, headers: {} });

    const result = await downloadCustomerStatementPdf("customer-2");

    expect(result.fileName).toBe("customer-statement-customer-2.pdf");
  });
});
