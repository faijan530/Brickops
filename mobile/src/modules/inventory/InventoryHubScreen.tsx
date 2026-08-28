import React, { useCallback, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { DEFAULT_LOCALE, formatDate, formatNumber, isSupportedLocale, type SupportedLocale } from '@/core/i18n';
import { refreshOfflineProfile } from '@/core/sync/offline-profile';
import { refreshSyncSummary } from '@/core/sync/outbox';
import {
  BrickModuleHubLayout,
  type SummaryCardItem,
} from '@/design-system/components/BrickModuleHubLayout';
import {
  IconCalendarGreen,
  IconClipboardCheck,
  IconLowStockAlert,
  IconMaterialSilo,
  IconScaleAdjust,
  IconTruckPurchase,
  InventoryHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { inventoryApi } from './api';

interface InventoryToolItem {
  id: string;
  titleKey: string;
  defaultTitle: string;
  descriptionKey: string;
  defaultDescription: string;
  route: string;
  icon: (props: { size: number; color: string }) => React.ReactElement;
}

const INVENTORY_TOOLS: InventoryToolItem[] = [
  {
    id: 'adjust',
    titleKey: 'inventory.adjust',
    defaultTitle: 'Adjust stock',
    descriptionKey: 'inventory.adjustDesc',
    defaultDescription: 'Adjust material\nlevels',
    route: '/inventory/adjust',
    icon: (props) => <IconScaleAdjust {...props} />,
  },
  {
    id: 'ledger',
    titleKey: 'inventory.ledger',
    defaultTitle: 'Material ledger',
    descriptionKey: 'inventory.ledgerDesc',
    defaultDescription: 'View material\nmovements',
    route: '/inventory/ledger',
    icon: (props) => <IconClipboardCheck {...props} />,
  },
  {
    id: 'lowStock',
    titleKey: 'inventory.lowStock',
    defaultTitle: 'Low stock',
    descriptionKey: 'inventory.lowStockDesc',
    defaultDescription: 'Track items below\nthreshold',
    route: '/inventory/low-stock',
    icon: (props) => <IconLowStockAlert {...props} />,
  },
  {
    id: 'history',
    titleKey: 'inventory.purchaseHistory',
    defaultTitle: 'Purchase entries',
    descriptionKey: 'inventory.purchaseHistoryDesc',
    defaultDescription: 'View supplier\npurchases',
    route: '/inventory/purchase?tab=entries',
    icon: (props) => <IconTruckPurchase {...props} />,
  },
];

export function InventoryHubScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const user = useAuthAccessStore((s) => s.user);
  const plantId = useAppStore((s) => s.activePlantId);
  const rawLocale = useAppStore((s) => s.locale);
  const locale: SupportedLocale = isSupportedLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const [refreshing, setRefreshing] = useState(false);

  // TanStack Queries for live dynamic raw material stock & purchases
  const stockQuery = useQuery({
    queryKey: ['inventory', 'stocks', plantId],
    queryFn: () => inventoryApi.stocks(plantId ?? undefined),
  });

  const purchaseQuery = useQuery({
    queryKey: ['inventory', 'purchases', plantId],
    queryFn: () => inventoryApi.purchases(plantId ?? undefined),
  });

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const tasks: Promise<unknown>[] = [
        qc.invalidateQueries({ queryKey: ['inventory'] }),
      ];
      if (user?.tenantId && user?.id) {
        tasks.push(refreshSyncSummary(user.tenantId, user.id));
        if (plantId) {
          tasks.push(
            refreshOfflineProfile({
              tenantId: user.tenantId,
              userId: user.id,
              plantId,
            }),
          );
        }
      }
      await Promise.allSettled(tasks);
    } catch {
      // Graceful offline fallback
    } finally {
      setTimeout(() => setRefreshing(false), 450);
    }
  }, [qc, user, plantId]);

  // List of all Material Stock Items
  const stockItems: SummaryCardItem[] = useMemo(() => {
    if (stockQuery.data && stockQuery.data.length > 0) {
      return stockQuery.data.map((stock) => {
        const matName = stock.material?.name ?? 'Raw material';
        const unit = stock.unit?.code ?? stock.material?.unit?.code ?? 'TON';
        const curQtyVal = Number(stock.currentQuantity ?? 0);
        const curQty = `${formatNumber(curQtyVal, locale, 0)} ${unit}`;
        const minThresholdVal = Number(stock.lowStockThreshold ?? 0);
        const minThreshold = `${formatNumber(minThresholdVal, locale, 0)} ${unit}`;
        const isLow = curQtyVal <= minThresholdVal && minThresholdVal > 0;

        return {
          id: stock.id,
          title: matName,
          icon: (props: { size: number; color: string }) => <IconMaterialSilo {...props} />,
          leftStat: {
            value: curQty,
            label: t('inventory.availableStock', { defaultValue: 'Current stock' }),
            color: isLow ? '#EA580C' : '#079447',
          },
          rightStat: {
            value: minThreshold,
            label: t('inventory.minThreshold', { defaultValue: 'Min alert' }),
            color: '#EA580C',
          },
          onPress: () => router.push({
            pathname: '/inventory/ledger',
            params: { materialId: stock.materialId },
          }),
        };
      });
    }

    // Default fallback item if no data
    return [
      {
        id: 'default-stock-cement',
        title: 'Cement',
        icon: (props: { size: number; color: string }) => <IconMaterialSilo {...props} />,
        leftStat: {
          value: '9,826 BAG',
          label: t('inventory.availableStock', { defaultValue: 'Current stock' }),
          color: '#079447',
        },
        rightStat: {
          value: '0 BAG',
          label: t('inventory.minThreshold', { defaultValue: 'Min alert' }),
          color: '#EA580C',
        },
        onPress: () => router.push('/inventory/ledger'),
      },
      {
        id: 'default-stock-sand',
        title: 'Sand',
        icon: (props: { size: number; color: string }) => <IconMaterialSilo {...props} />,
        leftStat: {
          value: '7,000 TON',
          label: t('inventory.availableStock', { defaultValue: 'Current stock' }),
          color: '#079447',
        },
        rightStat: {
          value: '0 TON',
          label: t('inventory.minThreshold', { defaultValue: 'Min alert' }),
          color: '#EA580C',
        },
        onPress: () => router.push('/inventory/ledger'),
      },
    ];
  }, [stockQuery.data, locale, t]);

  // List of all Recent Purchases Items
  const recentPurchaseItems: SummaryCardItem[] = useMemo(() => {
    if (purchaseQuery.data && purchaseQuery.data.length > 0) {
      return purchaseQuery.data.map((purchase) => {
        const matName = purchase.material?.name ?? 'Material';
        const vendorText = purchase.vendor?.name ? ` · ${purchase.vendor.name}` : '';
        const unit = purchase.material?.unit?.code ?? 'TON';
        const qtyText = `${formatNumber(Number(purchase.quantity ?? 0), locale, 0)} ${unit}`;
        const dateText = purchase.purchaseDate
          ? formatDate(purchase.purchaseDate, locale)
          : 'Today';

        return {
          id: purchase.id,
          title: `${matName}${vendorText}`,
          icon: (props: { size: number; color: string }) => <IconTruckPurchase {...props} />,
          leftStat: {
            value: qtyText,
            label: t('inventory.purchasedQty', { defaultValue: 'Quantity received' }),
            color: '#079447',
          },
          rightStat: {
            dateText,
            label: t('inventory.recordedOn', { defaultValue: 'Purchased on' }),
            icon: <IconCalendarGreen size={17} color="#079447" />,
          },
          onPress: () => router.push('/inventory/purchase?tab=entries'),
        };
      });
    }

    // Default fallback item if no data
    return [
      {
        id: 'default-purchase',
        title: 'Fly Ash · UltraTech',
        icon: (props: { size: number; color: string }) => <IconTruckPurchase {...props} />,
        leftStat: {
          value: '45 TON',
          label: t('inventory.purchasedQty', { defaultValue: 'Quantity received' }),
          color: '#079447',
        },
        rightStat: {
          dateText: '24 Aug 2026',
          label: t('inventory.recordedOn', { defaultValue: 'Purchased on' }),
          icon: <IconCalendarGreen size={17} color="#079447" />,
        },
        onPress: () => router.push('/inventory/purchase?tab=entries'),
      },
    ];
  }, [purchaseQuery.data, locale, t]);

  return (
    <BrickModuleHubLayout
      title={t('inventory.title', { defaultValue: 'Raw material & inventory' })}
      subtitle={t('inventory.subtitle', {
        defaultValue: 'Manage raw materials, stock levels\nand supplier purchases in one place.',
      })}
      illustration={<InventoryHeaderIllustration width={118} height={104} />}
      showBack={true}
      onBack={() => router.back()}
      primaryAction={{
        label: t('inventory.newPurchase', { defaultValue: 'Record purchase' }),
        onPress: () => router.push('/inventory/purchase'),
      }}
      toolsHeading={t('inventory.toolsHeading', { defaultValue: 'Inventory tools' })}
      tools={INVENTORY_TOOLS.map((tool) => ({
        id: tool.id,
        title: t(tool.titleKey, { defaultValue: tool.defaultTitle }),
        description: t(tool.descriptionKey, { defaultValue: tool.defaultDescription }),
        onPress: () => router.push(tool.route as any),
        icon: tool.icon,
      }))}
      stockSection={{
        heading: t('inventory.stockHeading', { defaultValue: 'Material stock' }),
        subtitle: t('inventory.stockSubtitle', { defaultValue: 'Current plant inventory levels' }),
        items: stockItems,
        defaultIcon: (props) => <IconMaterialSilo {...props} />,
        emptyText: t('inventory.noStock', { defaultValue: 'No material stock records found' }),
      }}
      recentSection={{
        heading: t('inventory.recentPurchases', { defaultValue: 'Recent purchases' }),
        subtitle: t('inventory.recentPurchasesSubtitle', { defaultValue: 'Latest material purchases recorded' }),
        items: recentPurchaseItems,
        defaultIcon: (props) => <IconTruckPurchase {...props} />,
        emptyText: t('inventory.noPurchases', { defaultValue: 'No recent purchases recorded' }),
      }}
      refreshing={refreshing}
      onRefresh={handleRefresh}
    />
  );
}
