export function isValidIndianMobile(value:string):boolean{return value===''||/^[6-9]\d{9}$/.test(value)}
export function isValidGstin(value:string):boolean{return value===''||/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[A-Z0-9]{3}$/.test(value.toUpperCase())}
export function isValidCustomerPayment(amount:number):boolean{return Number.isFinite(amount)&&amount>0}
export function balanceSemantic(outstanding:number,advance:number):'OUTSTANDING'|'ADVANCE'|'SETTLED'|'MIXED'{if(outstanding>0&&advance>0)return'MIXED';if(outstanding>0)return'OUTSTANDING';if(advance>0)return'ADVANCE';return'SETTLED'}
