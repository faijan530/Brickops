import { apiRequest } from '@/core/api/client';

export type PaymentMethod='CASH'|'UPI'|'BANK_TRANSFER'|'CHEQUE';
export type PaymentPurpose='AUTO'|'ADVANCE';
export type Customer={id:string;name:string;mobile?:string|null;gstin?:string|null;address?:string|null;district?:string|null;state?:string|null;deliveryNotes?:string|null;transportNotes?:string|null;creditLimit?:string|null;notes?:string|null;status:'ACTIVE'|'INACTIVE';createdAt?:string;updatedAt?:string};
export type CustomerSummary={customerId:string;totalSales:string;totalReceived:string;currentOutstanding:string;availableAdvance?:string;lastPaymentDate?:string|null;lastSaleDate?:string|null;updatedAt:string};
export type CustomerPayment={id:string;customerId:string;amount:string;paymentMethod:PaymentMethod;status:'ACTIVE'|'REVERSED';paymentDate:string;notes?:string|null;createdAt:string;allocations?:{saleId:string;amount:string}[];reversalReason?:string|null};
export type CustomerStatement={customer:Customer;summary:CustomerSummary|null;statement:{openingBalance:number;closingBalance:number;totals:{debit:number;credit:number;net:number};dateFrom:string|null;dateTo:string|null};ledger:{rows:{id:string;entryType:string;debit:string;credit:string;balanceAfter:string;referenceType?:string|null;notes?:string|null;createdAt:string}[];total:number;page:number;pageSize:number}};
export type Settlement={
  id: string;
  customerId?: string | null;
  saleId?: string | null;
  amount?: string | number;
  settledAmount?: string | number;
  transactionDate?: string;
  settlementDate?: string;
  createdAt?: string;
  status: 'ACTIVE' | 'REVERSED';
  reversalReason?: string | null;
  sale?: { id: string; invoiceNumber?: string | null; totalAmount?: string | number } | null;
};
export type CustomerSync={customers:Pick<Customer,'id'|'name'|'mobile'|'gstin'|'district'|'status'>[];summaries:{customerId:string;currentOutstanding:string;availableAdvance?:string;lastPaymentDate?:string|null;lastSaleDate?:string|null;updatedAt:string}[];recentPayments:{id:string;customerId:string;amount:string;paymentMethod:PaymentMethod;paymentDate:string;notes?:string|null;createdAt:string}[];generatedAt:string};
export type CashierOption={id:string;isActive:boolean;plantId:string;user:{fullName:string}};

function q(params:Record<string,string|number|undefined>){const s=new URLSearchParams();Object.entries(params).forEach(([k,v])=>{if(v!==undefined&&v!=='')s.set(k,String(v))});return s.toString()?`?${s}`:''}
export const customersApi={
  sync:()=>apiRequest<CustomerSync>('/customer-sync'),
  list:(search?:string)=>apiRequest<Customer[]>(`/customers${q({search,status:'ALL',page:1,pageSize:100})}`),
  get:(id:string)=>apiRequest<Customer>(`/customers/${id}`),
  create:(payload:{name:string;mobile?:string;gstin?:string;address?:string;district?:string;state?:string;creditLimit?:number;notes?:string;idempotencyKey:string;openingBalance?:{amount:number;balanceType:'CUSTOMER_OWES'|'ADVANCE';asOfDate?:string;remarks?:string}})=>apiRequest<Customer>('/customers',{method:'POST',body:JSON.stringify(payload)}),
  update:(id:string,payload:Partial<Customer>&{idempotencyKey:string})=>apiRequest(`/customers/${id}`,{method:'PATCH',body:JSON.stringify(payload)}),
  summary:(id:string)=>apiRequest<CustomerSummary|null>(`/customer-summary/${id}`),
  payments:(id:string)=>apiRequest<{rows:CustomerPayment[];total:number;page:number;pageSize:number}>(`/customer-payments${q({customerId:id,page:1,pageSize:100})}`),
  pay:(payload:{customerId:string;amount:number;paymentMethod:PaymentMethod;paymentDate:string;notes?:string;idempotencyKey:string;cashierId?:string;purpose:PaymentPurpose})=>apiRequest<CustomerPayment>('/customer-payments',{method:'POST',body:JSON.stringify(payload)}),
  reversePayment:(paymentId:string,customerId:string,reason:string)=>apiRequest(`/customer-payments/${paymentId}/reverse`,{method:'POST',body:JSON.stringify({customerId,reason})}),
  statement:(id:string)=>apiRequest<CustomerStatement>(`/customer-statements/${id}?page=1&pageSize=100`),
  settlements:(id:string)=>apiRequest<{rows:Settlement[];total:number;page:number;pageSize:number}>(`/advance-settlements${q({customerId:id,page:1,pageSize:100})}`),
  reverseSettlement:(id:string,reason:string)=>apiRequest(`/advance-settlements/${id}/reverse`,{method:'POST',body:JSON.stringify({reason})}),
  cashiers:(plantId?:string)=>apiRequest<CashierOption[]>(`/cashiers${q({plantId})}`)
};
