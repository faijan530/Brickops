import assert from 'node:assert/strict'; import test from 'node:test';
import { buildDashboardCards, isValidCustomPeriod, orderDashboardCards } from '../src/modules/dashboard/model.ts';
import { currentMonthRange } from '../src/modules/reports/model.ts';

test('dashboard card builder respects server visibility sections',()=>{ const overview:any={operational:{production:{quantity:100,count:1},rawMaterialStock:{lowStockCount:2},finishedStock:{availableQuantity:80,itemCount:1},labour:null},financial:null}; const cards=buildDashboardCards(overview); assert.deepEqual(cards.map((c)=>c.key),['production','finishedStock','lowStock']); });
test('role-adaptive home prioritises accountant financial attention',()=>{ const cards:any=[{key:'production'},{key:'customerDue'},{key:'collections'},{key:'cashier'}]; assert.deepEqual(orderDashboardCards(cards,'Accountant').map((c)=>c.key),['collections','customerDue','cashier','production']); });
test('custom period requires ordered YYYY-MM-DD values',()=>{ assert.equal(isValidCustomPeriod('CUSTOM','2026-08-01','2026-08-22'),true); assert.equal(isValidCustomPeriod('CUSTOM','2026-08-22','2026-08-01'),false); assert.equal(isValidCustomPeriod('TODAY','',''),true); });
test('report range is ordered and ends at the requested time',()=>{ const now=new Date('2026-08-22T10:00:00.000Z'); const range=currentMonthRange(now); assert.ok(Date.parse(range.dateFrom)<=Date.parse(range.dateTo)); assert.equal(range.dateTo,now.toISOString()); });
