export type PricingMode='RATE_BASED'|'TOTAL_BASED';export type SaleDraftItem={id:string;brickSizeId:string;quantity:string;pricingMode:PricingMode;rate:string;agreedTotal:string};
export function itemRate(item:SaleDraftItem):number{const q=Number(item.quantity);if(!Number.isFinite(q)||q<=0)return NaN;if(item.pricingMode==='RATE_BASED')return Number(item.rate);return Number(item.agreedTotal)/q}
export function itemTotal(item:SaleDraftItem):number{const q=Number(item.quantity);const r=itemRate(item);return q*r}
export function saleSubtotal(items:SaleDraftItem[]):number{return items.reduce((sum,item)=>{const value=itemTotal(item);return sum+(Number.isFinite(value)?value:0)},0)}
export function validSaleItems(items:SaleDraftItem[]):boolean{return items.length>0&&items.every(i=>i.brickSizeId&&Number(i.quantity)>0&&Number.isFinite(itemRate(i))&&itemRate(i)>=0)}
