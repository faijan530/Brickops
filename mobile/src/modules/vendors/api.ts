import { apiRequest } from '@/core/api/client';
export type PaymentMethod='CASH'|'UPI'|'BANK_TRANSFER'|'CHEQUE';export type PaymentPurpose='AUTO'|'ADVANCE';
export type Vendor={id:string;name:string;mobile?:string|null;gstin?:string|null;address?:string|null;district?:string|null;state?:string|null;notes?:string|null;status:'ACTIVE'|'INACTIVE';openingBalance?:{amount:string;balanceType:'WE_OWE'|'ADVANCE';asOfDate?:string|null;remarks?:string|null}|null;accountSummary?:VendorSummary|null};
export type VendorSummary={vendorId:string;totalPurchase:string;totalPaid:string;currentOutstanding:string;availableAdvance?:string;lastPaymentDate?:string|null;lastPurchaseDate?:string|null;updatedAt:string};
export type VendorPayment={id:string;vendorId:string;amount:string;paymentMethod:PaymentMethod;paymentDate:string;purpose?:PaymentPurpose;notes?:string|null;cashierId?:string|null;plantId?:string|null;createdAt:string};
export type VendorLedger={id:string;vendorId:string;referenceId?:string|null;referenceType?:string|null;entryType:string;debit:string;credit:string;balanceAfter:string;notes?:string|null;createdAt:string;purchaseMeta?:{invoiceNumber?:string|null;materialName?:string;quantity?:string|number;rate?:string|number;paidAmount?:string|number;dueAmount?:string|number;advanceApplied?:string|number;paymentStatus?:string}|null};
export type VendorSync={vendors:Vendor[];summaries:VendorSummary[];recentPayments:VendorPayment[];generatedAt:string};
export type Settlement = {
  id: string;
  vendorId?: string | null;
  customerId?: string | null;
  purchaseId?: string | null;
  materialPurchaseId?: string | null;
  saleId?: string | null;
  amount?: string | number;
  settledAmount?: string | number;
  transactionDate?: string;
  settlementDate?: string;
  createdAt?: string;
  status: 'ACTIVE' | 'REVERSED';
  purchase?: { id: string; invoiceNumber?: string | null; totalAmount?: string | number } | null;
  materialPurchase?: { id: string; invoiceNumber?: string | null } | null;
  sale?: { id: string; invoiceNumber?: string | null; totalAmount?: string | number } | null;
};
export type CashierOption = { id: string; plantId: string; isActive: boolean; user: { fullName: string } };
function q(p:Record<string,string|number|undefined>){const s=new URLSearchParams();Object.entries(p).forEach(([k,v])=>{if(v!==undefined&&v!=='')s.set(k,String(v))});return s.toString()?`?${s}`:''}
export const vendorsApi={sync:()=>apiRequest<VendorSync>('/vendor-sync'),list:(search?:string)=>apiRequest<Vendor[]>(`/vendors${q({search,status:'ALL',page:1,pageSize:100})}`),get:(id:string)=>apiRequest<Vendor>(`/vendors/${id}`),create:(p:{name:string;mobile?:string;gstin?:string;address?:string;district?:string;state?:string;notes?:string;openingBalance?:{amount:number;balanceType:'WE_OWE'|'ADVANCE';asOfDate?:string;remarks?:string}})=>apiRequest<Vendor>('/vendors',{method:'POST',body:JSON.stringify(p)}),update:(id:string,p:Partial<Vendor>)=>apiRequest(`/vendors/${id}`,{method:'PATCH',body:JSON.stringify(p)}),summary:(id:string)=>apiRequest<VendorSummary|null>(`/vendor-summary/${id}`),ledger:(id:string)=>apiRequest<{rows:VendorLedger[];total:number;page:number;pageSize:number}>(`/vendor-ledger/${id}?page=1&pageSize=100`),payments:(id:string)=>apiRequest<VendorPayment[]>(`/vendor-payments${q({vendorId:id,page:1,pageSize:100})}`),pay:(p:{vendorId:string;amount:number;paymentMethod:PaymentMethod;paymentDate:string;notes?:string;idempotencyKey:string;cashierId?:string;plantId?:string;purpose:PaymentPurpose})=>apiRequest<VendorPayment>('/vendor-payments',{method:'POST',body:JSON.stringify(p)}),reversePayment:(id:string,reason:string)=>apiRequest(`/vendor-payments/${id}/reverse`,{method:'POST',body:JSON.stringify({reason})}),settlements:(id:string)=>apiRequest<{rows:Settlement[];total:number;page:number;pageSize:number}>(`/advance-settlements${q({vendorId:id,page:1,pageSize:100})}`),reverseSettlement:(id:string,reason:string)=>apiRequest(`/advance-settlements/${id}/reverse`,{method:'POST',body:JSON.stringify({reason})}),cashiers:(plantId?:string)=>apiRequest<CashierOption[]>(`/cashiers${q({plantId})}`)};
