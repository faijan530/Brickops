import { AppError } from "../../../core/exceptions/app-error";
import { CustomerRepository } from "../../customer/repository/customer.repository";
import { CustomerSummaryRepository } from "../repository/customer-summary.repository";
import { buildSalesReportDateRangeLabel, formatSalesReportDate, formatSalesReportDateTime } from "../../sales/service/sales-report-format";
import { buildCustomerOutstandingReportPdf } from "./customer-outstanding-report-pdf";
import { CustomerStatementService } from "../../customer-statement/service/customer-statement.service";

export class CustomerSummaryService {
  private readonly repo = new CustomerSummaryRepository();
  private readonly customerRepo = new CustomerRepository();
  private readonly statementService = new CustomerStatementService();

  async getByCustomer(tenantId: string, userId: string, customerId: string) {
    await this.statementService.authorizeStatementAccess({ tenantId, userId, customerId });
    return this.repo.getByCustomer(tenantId, customerId);
  }

  async listOutstanding(
    tenantId: string,
    userId: string,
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
      salesDateFrom?: string;
      salesDateTo?: string;
      paymentStatus?: "DUE" | "PAID";
    }
  ) {
    const customerIds = await this.statementService.resolveAuthorizedFinancialCustomerIds({ tenantId, userId });
    return this.repo.listOutstanding(tenantId, page, pageSize, {
      search: filters?.search,
      state: filters?.state,
      district: filters?.district,
      minOutstanding: filters?.minOutstanding,
      maxOutstanding: filters?.maxOutstanding,
      overdueOnly: filters?.overdueOnly,
      overdueDays: filters?.overdueDays,
      salesDateFrom: filters?.salesDateFrom ? new Date(filters.salesDateFrom) : undefined,
      salesDateTo: filters?.salesDateTo ? new Date(filters.salesDateTo) : undefined,
      paymentStatus: filters?.paymentStatus,
      customerIds: customerIds ?? undefined
    });
  }

  async exportPdf(
    tenantId: string,
    userId: string,
    filters?: {
      search?: string;
      state?: string;
      district?: string;
      minOutstanding?: number;
      maxOutstanding?: number;
      overdueOnly?: boolean;
      overdueDays?: number;
      salesDateFrom?: string;
      salesDateTo?: string;
      paymentStatus?: "DUE" | "PAID";
    }
  ) {
    const customerIds = await this.statementService.resolveAuthorizedFinancialCustomerIds({ tenantId, userId });
    const report = await this.repo.listOutstandingForPdf(tenantId, {
      search: filters?.search,
      state: filters?.state,
      district: filters?.district,
      minOutstanding: filters?.minOutstanding,
      maxOutstanding: filters?.maxOutstanding,
      overdueOnly: filters?.overdueOnly,
      overdueDays: filters?.overdueDays,
      salesDateFrom: filters?.salesDateFrom ? new Date(filters.salesDateFrom) : undefined,
      salesDateTo: filters?.salesDateTo ? new Date(filters.salesDateTo) : undefined,
      paymentStatus: filters?.paymentStatus,
      customerIds: customerIds ?? undefined
    });

    if (!report.rows.length) {
      throw new AppError("No customer receivables found for the selected filters.", 404, "CUSTOMER_RECEIVABLES_EMPTY");
    }

    const pdf = buildCustomerOutstandingReportPdf({
      generatedAtLabel: formatSalesReportDateTime(new Date()),
      paymentStatusLabel: filters?.paymentStatus === "DUE" ? "Due" : filters?.paymentStatus === "PAID" ? "Paid" : "All",
      dateRangeLabel: buildSalesReportDateRangeLabel({ salesDateFrom: filters?.salesDateFrom, salesDateTo: filters?.salesDateTo }),
      rows: report.rows.map((row, index) => ({
        index: index + 1,
        customerName: row.customerName,
        customerMobile: row.customerMobile,
        district: row.district,
        totalBilling: row.totalBilling,
        totalReceived: row.totalReceived,
        totalOutstanding: row.totalOutstanding,
        lastSaleDate: row.lastSaleDate ? formatSalesReportDate(row.lastSaleDate.toISOString()) : "-",
        status: row.totalOutstanding > 0 ? "DUE" as const : "PAID" as const
      })),
      summary: report.summary
    });

    const status = filters?.paymentStatus ? filters.paymentStatus.toLowerCase() : "all";
    const from = filters?.salesDateFrom ? formatSalesReportDate(filters.salesDateFrom).replace(/ /g, "-") : "all-dates";
    const to = filters?.salesDateTo ? formatSalesReportDate(filters.salesDateTo).replace(/ /g, "-") : filters?.salesDateFrom ? "present" : "all-dates";

    return {
      pdf,
      fileName: `brickops-customer-outstanding-${status}-${from}-to-${to}.pdf`
    };
  }

  async getDashboard(tenantId: string, userId: string) {
    const customerIds = await this.statementService.resolveAuthorizedFinancialCustomerIds({ tenantId, userId });
    return this.repo.getDashboard(tenantId, customerIds ?? undefined);
  }

  async reconcile(tenantId: string, userId: string, customerId: string) {
    await this.statementService.authorizeStatementAccess({ tenantId, userId, customerId });
    return this.repo.reconcile(tenantId, customerId);
  }
}
