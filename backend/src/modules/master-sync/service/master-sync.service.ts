import { MasterSyncRepository } from "../repository/master-sync.repository";

export class MasterSyncService {
  private readonly repository = new MasterSyncRepository();

  getSnapshot(tenantId: string) { return this.repository.getSnapshot(tenantId); }
  getVersion(tenantId: string) { return this.repository.getVersion(tenantId); }
}
