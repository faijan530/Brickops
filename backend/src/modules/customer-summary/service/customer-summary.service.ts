import { AppError } from "../../../core/exceptions/app-error";
import { CustomerRepository } from "../../customer/repository/customer.repository";
import { CustomerSummaryRepository } from "../repository/customer-summary.repository";

export class CustomerSummaryService {
  private readonly repo = new CustomerSummaryRepository();
  private readonly customerRepo = new CustomerRepository();

  async getByCustomer(tenantId: string, customerId: string) {
    const customer = await this.customerRepo.findById(tenantId, customerId);
    if (!customer) throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");

    return this.repo.getByCustomer(tenantId, customerId);
  }

  listOutstanding(
    tenantId: string,
    page?: number,
    pageSize?: number,
    filters?: {
      search?: string;
      state?: string;
      district?: string;
      minOutstanding?: number;
      maxOutstanding?: number;
      overdueOnly?: boolean;
      overdueDays?: number;
      dateFrom?: string;
      dateTo?: string;
    }
  ) {
    return this.repo.listOutstanding(tenantId, page, pageSize, {
      search: filters?.search,
      state: filters?.state,
      district: filters?.district,
      minOutstanding: filters?.minOutstanding,
      maxOutstanding: filters?.maxOutstanding,
      overdueOnly: filters?.overdueOnly,
      overdueDays: filters?.overdueDays,
      dateFrom: filters?.dateFrom ? new Date(filters.dateFrom) : undefined,
      dateTo: filters?.dateTo ? new Date(filters.dateTo) : undefined
    });
  }

  getDashboard(tenantId: string) {
    return this.repo.getDashboard(tenantId);
  }

  async reconcile(tenantId: string, customerId: string) {
    const customer = await this.customerRepo.findById(tenantId, customerId);
    if (!customer) throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");
    return this.repo.reconcile(tenantId, customerId);
  }
}
