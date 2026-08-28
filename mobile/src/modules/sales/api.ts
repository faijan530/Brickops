import { apiRequest } from '@/core/api/client';

export type PaymentMethod='CASH'|'UPI'|'BANK_TRANSFER'|'CHEQUE';
export type InvoiceType='GST'|'NON_GST';
export type FinishedGoodSaleItemInput={itemType?:'FINISHED_GOOD';brickSizeId:string;quantity:number;rate:number};
export type MaterialSaleItemInput={itemType:'MATERIAL';materialId:string;quantity:number;rate:number};
export type SaleItemInput=FinishedGoodSaleItemInput|MaterialSaleItemInput;
export type SalePayload={plantId:string;customerId:string;salesDate:string;notes?:string;transportNotes?:string;idempotencyKey:string;invoiceType:InvoiceType;receivedAmount?:number;transportCharge?:number;items:SaleItemInput[];paymentMethod?:PaymentMethod;cashierId?:string;useAdvance?:boolean};

export type SaleMaterialOption={
  materialId:string;
  name:string;
  unitId:string;
  unitName:string;
  unitCode:string;
  isSellable:boolean;
  defaultSaleRate:string|null;
  salesDescription:string|null;
  hsnCode:string|null;
  defaultGstRate:string|null;
  currentQuantity:string;
  averageUnitCost:string|null;
  inventoryValue:string|null;
  costMethod:string|null;
  isTrusted:boolean|null;
  costStatus:'TRUSTED'|'NEEDS_CONFIRMATION'|'UNKNOWN';
};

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
    itemType?:'FINISHED_GOOD'|'MATERIAL';
    brickSizeId?:string|null;
    materialId?:string|null;
    unitId?:string|null;
    unitCode?:string|null;
    unitCodeSnapshot?:string|null;
    quantity:string|number;
    rate:string|number;
    amount:string|number;
    itemName?:string;
    itemNameSnapshot?:string;
    costUnitRateSnapshot?:string|number|null;
    costAmountSnapshot?:string|number|null;
    costTrustedSnapshot?:boolean;
    brickSize?:{name:string}|null;
  }[];
};
export type SaleList={rows:Sale[];total:number;page:number;pageSize:number;summary:{salesRecords:number;totalBilling:string|number;totalReceived:string|number;totalDue:string|number}};
export type CustomerOption={id:string;name:string;mobile?:string;gstin?:string|null};
export type CashierOption={id:string;isActive:boolean;user:{fullName:string}};
export type CustomerSummary={customerId:string;currentOutstanding:string;availableAdvance?:string|null;totalSales?:string;totalReceived?:string};
export type FinishedStockAvailabilityRow={brickSizeId:string;availableQuantity:string|number;damagedQuantity:string|number;updatedAt:string|null};

function q(p:Record<string,string|number|boolean|undefined>){const s=new URLSearchParams();Object.entries(p).forEach(([k,v])=>{if(v!==undefined)s.set(k,String(v))});return s.toString()?`?${s}`:''}

export const salesApi={
  create:(p:SalePayload)=>apiRequest<any>('/sales',{method:'POST',body:JSON.stringify(p)}),
  list:(plantId?:string)=>apiRequest<SaleList>(`/sales${q({plantId,page:1,pageSize:100})}`),
  get:(id:string)=>apiRequest<Sale>(`/sales/${id}`),
  cancel:(id:string,key:string)=>apiRequest<any>(`/sales/${id}/cancel`,{method:'POST',body:JSON.stringify({idempotencyKey:key})}),
  invoice:(saleId:string)=>apiRequest<any>(`/invoices/${saleId}`),
  invoices:(plantId?:string)=>apiRequest<SaleList>(`/invoices${q({plantId,page:1,pageSize:100})}`),
  ledger:(saleId:string)=>apiRequest<SaleList>(`/sales-ledger/${saleId}?page=1&pageSize=100`),
  customers:()=>apiRequest<CustomerOption[]>('/customers'),
  customerSummary:(customerId:string)=>apiRequest<CustomerSummary|null>(`/customer-summary/${customerId}`),
  cashiers:(plantId?:string)=>apiRequest<CashierOption[]>(`/cashiers${q({plantId})}`),
  finishedStockAvailability:(plantId:string,brickSizeIds:string[])=>
    apiRequest<FinishedStockAvailabilityRow[]>(`/finished-stock/availability?plantId=${encodeURIComponent(plantId)}&brickSizeIds=${encodeURIComponent(brickSizeIds.join(','))}`),
  materialOptions:(plantId:string,includeNonSellable=false)=>apiRequest<SaleMaterialOption[]>(`/sales/materials/options${q({plantId,includeNonSellable})}`),
  updateMaterialConfig:(materialId:string,p:{isSellable:boolean;defaultSaleRate?:number|null;salesDescription?:string|null;hsnCode?:string|null;defaultGstRate?:number|null})=>
    apiRequest<any>(`/sales/materials/${materialId}/config`,{method:'PATCH',body:JSON.stringify(p)}),
  setMaterialValuationBaseline:(materialId:string,p:{plantId:string;unitCost:number;reason:string})=>
    apiRequest<any>(`/sales/materials/${materialId}/valuation-baseline`,{method:'PATCH',body:JSON.stringify(p)})
};

