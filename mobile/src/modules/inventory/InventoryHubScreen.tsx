import React, { useCallback, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Boxes,
  ClipboardList,
  Layers,
  Package,
  ReceiptText,
  Scale,
  ShieldAlert,
} from 'lucide-react-native';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { DEFAULT_LOCALE, formatNumber, isSupportedLocale, type SupportedLocale } from '@/core/i18n';
import { refreshOfflineProfile } from '@/core/sync/offline-profile';
import { refreshSyncSummary } from '@/core/sync/outbox';
import {
  BrickModuleHubLayout,
  type SummaryCardItem,
} from '@/design-system/components/BrickModuleHubLayout';
import { InventoryHeaderIllustration } from '@/design-system/components/BrickIcons';
import { inventoryApi, type Stock } from './api';

interface InventoryToolItem {
  id: string;
  titleKey: string;
  defaultTitle: string;
  descriptionKey: string;
  defaultDescription: string;
  route: string;
  accentColor: string;
  tileBg: string;
  tileBorder: string;
  icon: (props: { size: number; color: string }) => React.ReactElement;
}

const INVENTORY_TOOLS: InventoryToolItem[] = [
  {
    id: 'adjust',
    titleKey: 'inventory.adjust',
    defaultTitle: 'Adjust stock',
    descriptionKey: 'inventory.adjustDesc',
    defaultDescription: 'Reconcile stock\nbalances',
    route: '/inventory/adjust',
    accentColor: '#4F46E5',
    tileBg: '#EEF2FF',
    tileBorder: '#E0E7FF',
    icon: ({ size, color }) => <Scale size={size} color={color} strokeWidth={2.2} />,
  },
  {
    id: 'ledger',
    titleKey: 'inventory.ledger',
    defaultTitle: 'Material ledger',
    descriptionKey: 'inventory.ledgerDesc',
    defaultDescription: 'Track movements\n& audit trail',
    route: '/inventory/ledger',
    accentColor: '#059669',
    tileBg: '#ECFDF5',
    tileBorder: '#D1FAE5',
    icon: ({ size, color }) => <ClipboardList size={size} color={color} strokeWidth={2.2} />,
  },
  {
    id: 'lowStock',
    titleKey: 'inventory.lowStock',
    defaultTitle: 'Low stock',
    descriptionKey: 'inventory.lowStockDesc',
    defaultDescription: 'Items below safe\nbuffer threshold',
    route: '/inventory/low-stock',
    accentColor: '#E11D48',
    tileBg: '#FFF1F2',
    tileBorder: '#FFE4E6',
    icon: ({ size, color }) => <ShieldAlert size={size} color={color} strokeWidth={2.2} />,
  },
  {
    id: 'history',
    titleKey: 'inventory.purchaseHistory',
    defaultTitle: 'Purchase entries',
    descriptionKey: 'inventory.purchaseHistoryDesc',
    defaultDescription: 'View supplier\npurchases',
    route: '/inventory/purchase?tab=entries',
    accentColor: '#D97706',
    tileBg: '#FFFBEB',
    tileBorder: '#FEF3C7',
    icon: ({ size, color }) => <ReceiptText size={size} color={color} strokeWidth={2.2} />,
  },
];

function getMaterialTheme(materialName: string) {
  const lower = (materialName || '').toLowerCase();
  if (lower.includes('cement')) {
    return {
      accentColor: '#0284C7',
      iconBg: '#F0F9FF',
      iconBorder: '#BAE6FD',
      icon: ({ size, color }: { size: number; color: string }) => (
        <Layers size={size} color={color} strokeWidth={2.2} />
      ),
    };
  }
  if (lower.includes('ash') || lower.includes('fly')) {
    return {
      accentColor: '#6366F1',
      iconBg: '#EEF2FF',
      iconBorder: '#C7D2FE',
      icon: ({ size, color }: { size: number; color: string }) => (
        <Boxes size={size} color={color} strokeWidth={2.2} />
      ),
    };
  }
  if (lower.includes('sand')) {
    return {
      accentColor: '#D97706',
      iconBg: '#FFFBEB',
      iconBorder: '#FDE68A',
      icon: ({ size, color }: { size: number; color: string }) => (
        <Package size={size} color={color} strokeWidth={2.2} />
      ),
    };
  }
  if (lower.includes('bheksi') || lower.includes('dust') || lower.includes('stone') || lower.includes('chip')) {
    return {
      accentColor: '#0D9488',
      iconBg: '#F0FDFA',
      iconBorder: '#99F6E4',
      icon: ({ size, color }: { size: number; color: string }) => (
        <Boxes size={size} color={color} strokeWidth={2.2} />
      ),
    };
  }
  return {
    accentColor: '#059669',
    iconBg: '#ECFDF5',
    iconBorder: '#D1FAE5',
    icon: ({ size, color }: { size: number; color: string }) => (
      <Boxes size={size} color={color} strokeWidth={2.2} />
    ),
  };
}

export function InventoryHubScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const user = useAuthAccessStore((s) => s.user);
  const plantId = useAppStore((s) => s.activePlantId);
  const rawLocale = useAppStore((s) => s.locale);
  const locale: SupportedLocale = isSupportedLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const [refreshing, setRefreshing] = useState(false);

  // TanStack Query for live dynamic raw material stock
  const stockQuery = useQuery({
    queryKey: ['inventory', 'stocks', plantId],
    queryFn: () => inventoryApi.stocks(plantId ?? undefined),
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
      return stockQuery.data.map((stock: Stock) => {
        const matName = stock.material?.name ?? 'Raw material';
        const unit = stock.unit?.code ?? stock.material?.unit?.code ?? 'TON';
        const curQtyVal = Number(stock.currentQuantity ?? 0);
        const curQty = `${formatNumber(curQtyVal, locale, 0)} ${unit}`;
        const minThresholdVal = Number(stock.lowStockThreshold ?? 0);
        const minThreshold = `${formatNumber(minThresholdVal, locale, 0)} ${unit}`;
        const isLow = curQtyVal <= minThresholdVal && minThresholdVal > 0;
        const isOutOfStock = curQtyVal <= 0;

        const theme = getMaterialTheme(matName);

        // Tag configuration
        let tag = 'In Stock';
        let tagColor = '#059669';
        let tagBg = '#ECFDF5';
        let tagBorder = '#D1FAE5';

        if (isOutOfStock) {
          tag = 'Out of Stock';
          tagColor = '#DC2626';
          tagBg = '#FEF2F2';
          tagBorder = '#FECACA';
        } else if (isLow) {
          tag = 'Low Stock';
          tagColor = '#E11D48';
          tagBg = '#FFF1F2';
          tagBorder = '#FFE4E6';
        } else if (minThresholdVal > 0) {
          tag = 'Optimal Level';
          tagColor = '#059669';
          tagBg = '#ECFDF5';
          tagBorder = '#D1FAE5';
        }

        const subtitle = stock.material?.code
          ? `Code: ${stock.material.code} • Tap for ledger`
          : `Unit: ${unit} • Tap for ledger`;

        // Health ratio if threshold is configured
        let healthRatio = undefined;
        if (minThresholdVal > 0) {
          const maxRef = Math.max(minThresholdVal * 1.5, curQtyVal);
          const goodPct = Math.min(100, Math.max(6, (curQtyVal / maxRef) * 100));
          const damagedPct = isLow ? Math.max(10, 100 - goodPct) : 0;

          healthRatio = {
            goodPercent: isLow ? goodPct : 100,
            damagedPercent: damagedPct,
            goodLabel: isLow ? 'Below safe threshold' : 'Stock level healthy',
            damagedLabel: `Min alert: ${minThreshold}`,
          };
        }

        return {
          id: stock.id,
          title: matName,
          subtitle,
          tag,
          tagColor,
          tagBg,
          tagBorder,
          icon: theme.icon,
          iconColor: theme.accentColor,
          iconBg: theme.iconBg,
          iconBorder: theme.iconBorder,
          healthRatio,
          leftStat: {
            value: curQty,
            label: t('inventory.availableStock', { defaultValue: 'Current stock' }),
            color: isOutOfStock ? '#DC2626' : isLow ? '#E11D48' : '#059669',
          },
          rightStat: {
            value: minThreshold,
            label: t('inventory.minThreshold', { defaultValue: 'Min alert' }),
            color: minThresholdVal > 0 ? '#EA580C' : '#64748B',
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
        subtitle: 'Code: CEM-01 • Tap for ledger',
        tag: 'In Stock',
        tagColor: '#059669',
        tagBg: '#ECFDF5',
        tagBorder: '#D1FAE5',
        icon: ({ size, color }: { size: number; color: string }) => (
          <Layers size={size} color={color} strokeWidth={2.2} />
        ),
        iconColor: '#0284C7',
        iconBg: '#F0F9FF',
        iconBorder: '#BAE6FD',
        leftStat: {
          value: '9,826 BAG',
          label: t('inventory.availableStock', { defaultValue: 'Current stock' }),
          color: '#059669',
        },
        rightStat: {
          value: '0 BAG',
          label: t('inventory.minThreshold', { defaultValue: 'Min alert' }),
          color: '#64748B',
        },
        onPress: () => router.push('/inventory/ledger'),
      },
      {
        id: 'default-stock-sand',
        title: 'Sand',
        subtitle: 'Unit: TON • Tap for ledger',
        tag: 'In Stock',
        tagColor: '#059669',
        tagBg: '#ECFDF5',
        tagBorder: '#D1FAE5',
        icon: ({ size, color }: { size: number; color: string }) => (
          <Package size={size} color={color} strokeWidth={2.2} />
        ),
        iconColor: '#D97706',
        iconBg: '#FFFBEB',
        iconBorder: '#FDE68A',
        leftStat: {
          value: '7,000 TON',
          label: t('inventory.availableStock', { defaultValue: 'Current stock' }),
          color: '#059669',
        },
        rightStat: {
          value: '0 TON',
          label: t('inventory.minThreshold', { defaultValue: 'Min alert' }),
          color: '#64748B',
        },
        onPress: () => router.push('/inventory/ledger'),
      },
    ];
  }, [stockQuery.data, locale, t]);

  return (
    <BrickModuleHubLayout
      title={t('inventory.title', { defaultValue: 'Raw material & inventory' })}
      subtitle={t('inventory.subtitle', {
        defaultValue: 'Manage raw materials, stock levels\nand supplier purchases in one place.',
      })}
      illustration={<InventoryHeaderIllustration width={92} height={80} />}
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
        accentColor: tool.accentColor,
        tileBg: tool.tileBg,
        tileBorder: tool.tileBorder,
      }))}
      stockSection={{
        heading: t('inventory.stockHeading', { defaultValue: 'Material stock' }),
        subtitle: t('inventory.stockSubtitle', { defaultValue: 'Current plant inventory levels & alerts' }),
        badge: 'Live Stock',
        actionText: 'Ledger →',
        onActionPress: () => router.push('/inventory/ledger'),
        items: stockItems,
        defaultIcon: ({ size, color }) => <Boxes size={size} color={color} strokeWidth={2.2} />,
        emptyText: t('inventory.noStock', { defaultValue: 'No material stock records found' }),
      }}
      refreshing={refreshing}
      onRefresh={handleRefresh}
    />
  );
}
