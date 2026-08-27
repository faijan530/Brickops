import { apiRequest } from '@/core/api/client';
export type PaymentMethod='CASH'|'UPI'|'BANK_TRANSFER'|'CHEQUE';export type InvoiceType='GST'|'NON_GST';
export type SaleItemInput={brickSizeId:string;quantity:number;rate:number};export type SalePayload={plantId:string;customerId:string;salesDate:string;notes?:string;transportNotes?:string;idempotencyKey:string;invoiceType:InvoiceType;receivedAmount?:number;transportCharge?:number;items:SaleItemInput[];paymentMethod?:PaymentMethod;cashierId?:string;useAdvance?:boolean};
export type Sale={
  id:string;
  saleId?:string;
  plantId:string;
  customerId:string;
  invoiceNumber:string;
  invoiceType:InvoiceType;
  salesDate:string;
  totalAmount:string|number;
  paidAmount?:string|number;
  dueAmount:string|number;
  salesStatus?:string;
  paymentStatus?:string;
  customerName?:string;
  customerMobile?:string;
  customerGstin?:string|null;
  customer?:{id?:string;name:string;mobile?:string};
  plant?:{id?:string;name:string};
  items?:{
    id?:string;
    brickSizeId?:string;
    quantity:string|number;
    rate:string|number;
    amount:string|number;
    itemName?:string;
    brickSize?:{name:string};
  }[];
};
export type SaleList={rows:Sale[];total:number;page:number;pageSize:number;summary:{salesRecords:number;totalBilling:string|number;totalReceived:string|number;totalDue:string|number}};
export type CustomerOption={id:string;name:string;mobile?:string;gstin?:string|null};export type CashierOption={id:string;isActive:boolean;user:{fullName:string}};
function q(p:Record<string,string|number|undefined>){const s=new URLSearchParams();Object.entries(p).forEach(([k,v])=>{if(v!==undefined)s.set(k,String(v))});return s.toString()?`?${s}`:''}
export const salesApi={create:(p:SalePayload)=>apiRequest<any>('/sales',{method:'POST',body:JSON.stringify(p)}),list:(plantId?:string)=>apiRequest<SaleList>(`/sales${q({plantId,page:1,pageSize:100})}`),get:(id:string)=>apiRequest<Sale>(`/sales/${id}`),cancel:(id:string,key:string)=>apiRequest<any>(`/sales/${id}/cancel`,{method:'POST',body:JSON.stringify({idempotencyKey:key})}),invoice:(saleId:string)=>apiRequest<any>(`/invoices/${saleId}`),invoices:(plantId?:string)=>apiRequest<SaleList>(`/invoices${q({plantId,page:1,pageSize:100})}`),ledger:(saleId:string)=>apiRequest<SaleList>(`/sales-ledger/${saleId}?page=1&pageSize=100`),customers:()=>apiRequest<CustomerOption[]>('/customers'),cashiers:(plantId?:string)=>apiRequest<CashierOption[]>(`/cashiers${q({plantId})}`)};
