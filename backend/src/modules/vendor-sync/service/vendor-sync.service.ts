import { VendorSyncRepository } from "../repository/vendor-sync.repository";

export class VendorSyncService {
  private readonly repository = new VendorSyncRepository();
  getSnapshot(tenantId: string) {
    return this.repository.getSnapshot(tenantId);
  }
}
