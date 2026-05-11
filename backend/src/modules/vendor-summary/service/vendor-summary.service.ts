import { AppError } from "../../../core/exceptions/app-error";
import { VendorRepository } from "../../vendor/repository/vendor.repository";
import { VendorSummaryRepository } from "../repository/vendor-summary.repository";

export class VendorSummaryService {
  private readonly repo = new VendorSummaryRepository();
  private readonly vendorRepo = new VendorRepository();

  async getByVendor(tenantId: string, vendorId: string) {
    const vendor = await this.vendorRepo.findById(tenantId, vendorId);
    if (!vendor) throw new AppError("Vendor not found", 404, "VENDOR_NOT_FOUND");

    return this.repo.getByVendor(tenantId, vendorId);
  }

  listOutstanding(tenantId: string, page?: number, pageSize?: number) {
    return this.repo.listOutstanding(tenantId, page, pageSize);
  }

  getDashboard(tenantId: string) {
    return this.repo.getDashboard(tenantId);
  }
}
