import { CustomerSyncRepository } from "../repository/customer-sync.repository";

export class CustomerSyncService {
  private readonly repository = new CustomerSyncRepository();

  getSnapshot(tenantId: string) {
    return this.repository.getSnapshot(tenantId);
  }
}
