import { writeReadCache } from '@/core/storage/read-cache';
import { telemetry } from '@/core/telemetry/telemetry';
import { customersApi } from '@/modules/customers/api';
import { expensesApi } from '@/modules/expenses/api';
import { inventoryApi } from '@/modules/inventory/api';
import { labourApi } from '@/modules/labour/api';
import { managementApi } from '@/modules/management/api';
import { productionApi } from '@/modules/production/api';
import { vendorsApi } from '@/modules/vendors/api';

export type OfflineProfileRefreshResult = {
  completed: number;
  failed: number;
};

export async function refreshOfflineProfile(input: {
  tenantId: string;
  userId: string;
  plantId: string;
}): Promise<OfflineProfileRefreshResult> {
  const { tenantId, userId, plantId } = input;
  const scopedKey = (namespace: string, scope = 'all') => `${namespace}:${tenantId}:${userId}:${scope}`;
  const write = <T>(key: string, data: T, scopedPlant: string | null = null) =>
    writeReadCache({ key, tenantId, userId, plantId: scopedPlant, data });

  const jobs: Array<Promise<void>> = [
    managementApi.bricks().then(async (rows) => {
      await Promise.all([
        write(scopedKey('production:bricks'), rows),
        write(scopedKey('sales:bricks'), rows)
      ]);
    }),
    managementApi.materials().then(async (rows) => {
      await Promise.all([
        write(scopedKey('purchase:materials'), rows),
        write(scopedKey('adjustment:materials'), rows)
      ]);
    }),
    productionApi.recipes().then((rows) => write(scopedKey('production:recipes'), rows)),
    customersApi.sync().then(async (snapshot) => {
      await write(`customers:sync:${tenantId}:${userId}`, snapshot);
      await write(scopedKey('sales:customers'), snapshot.customers.map((customer) => ({
        id: customer.id,
        name: customer.name,
        ...(customer.mobile ? { mobile: customer.mobile } : {}),
        ...(customer.gstin ? { gstin: customer.gstin } : {})
      })));
      await Promise.all(snapshot.summaries.map((summary) =>
        write(scopedKey(`customers:summary:${summary.customerId}`), {
          customerId: summary.customerId,
          totalSales: '0',
          totalReceived: '0',
          currentOutstanding: summary.currentOutstanding,
          lastPaymentDate: summary.lastPaymentDate ?? null,
          lastSaleDate: summary.lastSaleDate ?? null,
          updatedAt: summary.updatedAt
        })
      ));
    }),
    vendorsApi.sync().then(async (snapshot) => {
      await write(`vendors:sync:${tenantId}:${userId}`, snapshot);
      await write(scopedKey('purchase:vendors'), snapshot.vendors.map((vendor) => ({ id: vendor.id, name: vendor.name })));
      await Promise.all(snapshot.summaries.map((summary) => write(scopedKey(`vendors:summary:${summary.vendorId}`), summary)));
    }),
    inventoryApi.cashiers(plantId).then(async (rows) => {
      await Promise.all([
        write(scopedKey('purchase:cashiers', plantId), rows, plantId),
        write(scopedKey('sales:cashiers', plantId), rows, plantId),
        write(scopedKey('customers:cashiers', plantId), rows, plantId),
        write(scopedKey('vendors:cashiers', plantId), rows, plantId),
        write(`expense:cashiers:${tenantId}:${userId}:${plantId}`, rows, plantId),
        write(`labour:cashiers:${tenantId}:${userId}:${plantId}`, rows, plantId)
      ]);
    }),
    expensesApi.sync(plantId).then((snapshot) => write(`expense:sync:${tenantId}:${userId}:${plantId}`, snapshot, plantId)),
    Promise.all([labourApi.list(plantId), labourApi.categories]).then(async ([labours, categories]) => {
      await Promise.all([
        write(`labour:list:${tenantId}:${userId}:${plantId}`, labours.items, plantId),
        write(`labour:categories:${tenantId}:${userId}:${plantId}`, categories.items, plantId)
      ]);
    })
  ];

  const results = await Promise.allSettled(jobs);
  const failed = results.filter((result) => result.status === 'rejected').length;
  if (failed > 0) telemetry.track({ name: 'mobile.offline_profile.partial', category: 'sync', outcome: 'failure' });
  return { completed: results.length - failed, failed };
}
