import { CustomerStatementService } from "../../customer-statement/service/customer-statement.service";
import { CustomerSyncRepository } from "../repository/customer-sync.repository";

export class CustomerSyncService {
  private readonly repository = new CustomerSyncRepository();
  private readonly statementService = new CustomerStatementService();

  async getSnapshot(tenantId: string, userId: string) {
    const customerIds = await this.statementService.resolveAuthorizedFinancialCustomerIds({ tenantId, userId });
    return this.repository.getSnapshot(tenantId, customerIds ?? undefined);
  }
}
