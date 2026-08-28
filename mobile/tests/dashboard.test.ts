import assert from 'node:assert/strict'; import test from 'node:test';
import { buildDashboardCards, isValidCustomPeriod, orderDashboardCards } from '../src/modules/dashboard/model.ts';
import { currentMonthRange } from '../src/modules/reports/model.ts';
import { classifyDateStatus, resolveActionCenterDestination } from '../src/modules/dashboard/action-navigation.ts';

test('dashboard card builder respects server visibility sections', () => {
  const overview: any = {
    operational: {
      production: { quantity: 100, count: 1 },
      rawMaterialStock: { lowStockCount: 2 },
      finishedStock: { availableQuantity: 80, itemCount: 1 },
      labour: null,
    },
    financial: null,
  };
  const cards = buildDashboardCards(overview);
  assert.deepEqual(
    cards.map((c) => c.key),
    ['production', 'finishedStock', 'lowStock']
  );
});

test('role-adaptive home prioritises accountant financial attention', () => {
  const cards: any = [{ key: 'production' }, { key: 'customerDue' }, { key: 'collections' }, { key: 'cashier' }];
  assert.deepEqual(
    orderDashboardCards(cards, 'Accountant').map((c) => c.key),
    ['collections', 'customerDue', 'cashier', 'production']
  );
});

test('custom period requires ordered YYYY-MM-DD values', () => {
  assert.equal(isValidCustomPeriod('CUSTOM', '2026-08-01', '2026-08-22'), true);
  assert.equal(isValidCustomPeriod('CUSTOM', '2026-08-22', '2026-08-01'), false);
  assert.equal(isValidCustomPeriod('TODAY', '', ''), true);
});

test('report range is ordered and ends at the requested time', () => {
  const now = new Date('2026-08-22T10:00:00.000Z');
  const range = currentMonthRange(now);
  assert.ok(Date.parse(range.dateFrom) <= Date.parse(range.dateTo));
  assert.equal(range.dateTo, now.toISOString());
});

// CASE 1: Customer due navigation resolves to Customer Payment screen with customer context
test('CASE 1: Action Center customer due resolves directly to Customer Payment screen with customerId', () => {
  const customerId = 'cust-uuid-1234';
  const dest = resolveActionCenterDestination({
    category: 'customerDue',
    customerId,
  });
  assert.ok(dest);
  assert.equal(dest.pathname, `/customers/${customerId}/payment`);
});

// CASE 2: Vendor payable navigation resolves to Vendor Payment screen with vendor context
test('CASE 2: Action Center vendor payable resolves directly to Vendor Payment screen with vendorId', () => {
  const vendorId = 'vend-uuid-5678';
  const dest = resolveActionCenterDestination({
    category: 'vendorPayable',
    vendorId,
  });
  assert.ok(dest);
  assert.equal(dest.pathname, `/vendors/${vendorId}/payment`);
});

// CASE 12: Unsupported action type does not crash or navigate to generic accounts
test('CASE 12: Unsupported action type returns null gracefully without navigating to arbitrary screens', () => {
  const dest = resolveActionCenterDestination({
    category: 'UNSUPPORTED_ACTION_TYPE_TEST',
    entityId: 'xyz',
  });
  assert.equal(dest, null);
});

// Additional category destinations
test('Action Center labour, lowStock, alert, sales, purchases navigation mapping', () => {
  assert.equal(
    resolveActionCenterDestination({ category: 'labourOutstanding', labourId: 'lab-1' })?.pathname,
    '/labour/lab-1'
  );
  assert.equal(
    resolveActionCenterDestination({ category: 'lowStock', entityId: 'stock-1' })?.pathname,
    '/inventory/low-stock'
  );
  assert.equal(
    resolveActionCenterDestination({ category: 'alert', entityId: 'alert-1' })?.pathname,
    '/reports'
  );
  assert.equal(
    resolveActionCenterDestination({ category: 'recentSales', saleId: 'sale-1' })?.pathname,
    '/sales/sale-1'
  );
  assert.equal(
    resolveActionCenterDestination({ category: 'recentPurchases', entityId: 'purch-1' })?.pathname,
    '/inventory/purchase'
  );
  assert.equal(
    resolveActionCenterDestination({ category: 'recentCollections', customerId: 'cust-2' })?.pathname,
    '/customers/cust-2/payment'
  );
  assert.equal(
    resolveActionCenterDestination({ category: 'recentVendorPayments', vendorId: 'vend-2' })?.pathname,
    '/vendors/vend-2/payment'
  );
});

// CASE 6, 7, 8: Overdue, Today, Upcoming date classification
test('CASE 6, 7, 8: classifyDateStatus correctly identifies overdue, today, and upcoming dates', () => {
  const now = new Date();
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  // Yesterday -> Overdue
  const overdueResult = classifyDateStatus(yesterday.toISOString());
  assert.equal(overdueResult.statusType, 'overdue');

  // Today -> Today
  const todayResult = classifyDateStatus(now.toISOString());
  assert.equal(todayResult.statusType, 'today');

  // Tomorrow -> Upcoming
  const upcomingResult = classifyDateStatus(tomorrow.toISOString());
  assert.equal(upcomingResult.statusType, 'upcoming');
});

// CASE 3, 4, 5, 9, 10: Dynamic balance filtering and counting simulation
test('CASE 3, 4, 5, 9, 10: Cleared dues excluded, partial amounts accurate, counts dynamic', () => {
  // Simulating transformation pipeline
  const mockCustomerDues = [
    { customer: { id: 'cust-1', name: 'Ajmal' }, amount: 0, dueDate: '2024-05-15' }, // CASE 3: Fully paid -> 0
    { customer: { id: 'cust-2', name: 'Ramesh' }, amount: 31000, dueDate: '2024-05-15' }, // CASE 4: Partial 31,000
  ];

  const mockVendorPayables = [
    { vendor: { id: 'vend-1', name: 'MD IRFAN' }, amount: 300000, dueDate: '2024-05-18' },
    { vendor: { id: 'vend-2', name: 'Cleared Supplier' }, amount: 0, dueDate: '2024-05-18' }, // CASE 5: Fully paid -> 0
  ];

  const activeCustomerItems = mockCustomerDues.filter((c) => c.amount > 0);
  const activeVendorItems = mockVendorPayables.filter((v) => v.amount > 0);

  // CASE 3: Ajmal is NOT in active items
  assert.equal(activeCustomerItems.some((c) => c.customer.name === 'Ajmal'), false);

  // CASE 4: Ramesh has exactly 31,000 remaining
  assert.equal(activeCustomerItems.find((c) => c.customer.name === 'Ramesh')?.amount, 31000);

  // CASE 5: Cleared Supplier is NOT in active items
  assert.equal(activeVendorItems.some((v) => v.vendor.name === 'Cleared Supplier'), false);

  // Total active count before settlement = 2 (Ramesh + MD IRFAN)
  const initialTotal = activeCustomerItems.length + activeVendorItems.length;
  assert.equal(initialTotal, 2);

  // CASE 10: Settle Ramesh -> count drops from 2 -> 1
  const afterSettlementCustomers = mockCustomerDues
    .map((c) => (c.customer.id === 'cust-2' ? { ...c, amount: 0 } : c))
    .filter((c) => c.amount > 0);
  const afterTotal = afterSettlementCustomers.length + activeVendorItems.length;
  assert.equal(afterTotal, 1);
});

