import React, { useCallback, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  ClipboardList,
  History,
  HardHat,
  Layers,
  ShieldAlert,
} from 'lucide-react-native';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { formatNumber } from '@/core/i18n';
import { refreshOfflineProfile } from '@/core/sync/offline-profile';
import { refreshSyncSummary } from '@/core/sync/outbox';
import {
  BrickModuleHubLayout,
  type SummaryCardItem,
} from '@/design-system/components/BrickModuleHubLayout';
import {
  ProductionHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { productionApi } from '@/modules/production/api';

interface ToolItem {
  id: string;
  titleKey: string;
  defaultTitle: string;
  descriptionKey: string;
  defaultDescription: string;
  route: '/production/recipes' | '/production/history' | '/production/ledger' | '/production/damage' | '/production/labour';
  accentColor: string;
  tileBg: string;
  tileBorder: string;
  icon: (props: { size: number; color: string }) => React.ReactElement;
}

const PRODUCTION_TOOLS: ToolItem[] = [
  {
    id: 'history',
    titleKey: 'production.history',
    defaultTitle: 'Production history',
    descriptionKey: 'production.historyDesc',
    defaultDescription: 'Review, reverse & correct production',
    route: '/production/history',
    accentColor: '#0F766E',
    tileBg: '#F0FDFA',
    tileBorder: '#CCFBF1',
    icon: ({ size, color }) => <History size={size} color={color} strokeWidth={2.2} />,
  },
  {
    id: 'recipes',
    titleKey: 'production.recipes',
    defaultTitle: 'Recipes',
    descriptionKey: 'production.recipesDesc',
    defaultDescription: 'Manage mix formulas & materials',
    route: '/production/recipes',
    accentColor: '#4F46E5',
    tileBg: '#EEF2FF',
    tileBorder: '#E0E7FF',
    icon: ({ size, color }) => <BookOpen size={size} color={color} strokeWidth={2.2} />,
  },
  {
    id: 'ledger',
    titleKey: 'production.ledger',
    defaultTitle: 'Production ledger',
    descriptionKey: 'production.ledgerDesc',
    defaultDescription: 'Track live movements & logs',
    route: '/production/ledger',
    accentColor: '#059669',
    tileBg: '#ECFDF5',
    tileBorder: '#D1FAE5',
    icon: ({ size, color }) => <ClipboardList size={size} color={color} strokeWidth={2.2} />,
  },
  {
    id: 'damage',
    titleKey: 'production.damage',
    defaultTitle: 'Damage / breakage',
    descriptionKey: 'production.damageDesc',
    defaultDescription: 'Log breakage & defect entries',
    route: '/production/damage',
    accentColor: '#E11D48',
    tileBg: '#FFF1F2',
    tileBorder: '#FFE4E6',
    icon: ({ size, color }) => <ShieldAlert size={size} color={color} strokeWidth={2.2} />,
  },
  {
    id: 'labour',
    titleKey: 'production.labour',
    defaultTitle: 'Production labour',
    descriptionKey: 'production.labourDesc',
    defaultDescription: 'Track work entries & wages',
    route: '/production/labour',
    accentColor: '#D97706',
    tileBg: '#FFFBEB',
    tileBorder: '#FEF3C7',
    icon: ({ size, color }) => <HardHat size={size} color={color} strokeWidth={2.2} />,
  },
];

export function ProductionHubScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const user = useAuthAccessStore((s) => s.user);
  const plantId = useAppStore((s) => s.activePlantId);
  const locale = useAppStore((s) => s.locale) ?? 'en-IN';
  const [refreshing, setRefreshing] = useState(false);

  // TanStack Query for live finished goods inventory
  const stockQuery = useQuery({
    queryKey: ['production', 'stock', plantId],
    queryFn: () => productionApi.finished(plantId ?? undefined),
  });

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const tasks: Promise<unknown>[] = [
        qc.invalidateQueries({ queryKey: ['production'] }),
        qc.invalidateQueries({ queryKey: ['finished-stock'] }),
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

  // List of all Finished Stock items with live health calculation
  const stockItems: SummaryCardItem[] = useMemo(() => {
    if (stockQuery.data && stockQuery.data.length > 0) {
      return stockQuery.data.map((stock: any) => {
        const brickName = stock.brickSize?.name ?? stock.brickSizeId ?? '8 Inch Brick';
        const availRaw = Number(stock.availableQuantity ?? 0);
        const dmgRaw = Number(stock.damagedQuantity ?? 0);
        const total = availRaw + dmgRaw;

        const goodPct = total > 0 ? (availRaw / total) * 100 : 100;
        const dmgPct = total > 0 ? (dmgRaw / total) * 100 : 0;

        const availQty = formatNumber(availRaw, locale, 0);
        const dmgQty = formatNumber(dmgRaw, locale, 0);

        return {
          id: stock.id,
          title: brickName,
          subtitle: stock.brickSize?.dimensions ? `${stock.brickSize.dimensions} • Tap for ledger` : 'Tap to view stock ledger',
          tag: availRaw > 0 ? 'In Stock' : 'Low Stock',
          healthRatio: {
            goodPercent: goodPct,
            damagedPercent: dmgPct,
            goodLabel: `${goodPct.toFixed(1)}% Good stock`,
            damagedLabel: `${dmgPct.toFixed(1)}% Breakage`,
          },
          icon: ({ size, color }: { size: number; color: string }) => (
            <Layers size={size} color={color} strokeWidth={2.2} />
          ),
          leftStat: {
            value: availQty,
            label: t('production.available', { defaultValue: 'Available' }),
            color: '#059669',
          },
          rightStat: {
            value: dmgQty,
            label: t('production.damaged', { defaultValue: 'Damaged' }),
            color: '#EA580C',
          },
          onPress: () => router.push('/production/ledger'),
        };
      });
    }

    // Default fallback item
    return [
      {
        id: 'default-stock',
        title: 'Standard Brick',
        subtitle: '8 Inch Standard • Tap for ledger',
        tag: 'Initial Stock',
        healthRatio: {
          goodPercent: 100,
          damagedPercent: 0,
          goodLabel: '100% Quality rating',
          damagedLabel: '0% Breakage',
        },
        icon: ({ size, color }: { size: number; color: string }) => (
          <Layers size={size} color={color} strokeWidth={2.2} />
        ),
        leftStat: {
          value: '0',
          label: t('production.available', { defaultValue: 'Available' }),
          color: '#059669',
        },
        rightStat: {
          value: '0',
          label: t('production.damaged', { defaultValue: 'Damaged' }),
          color: '#EA580C',
        },
        onPress: () => router.push('/production/ledger'),
      },
    ];
  }, [stockQuery.data, locale, t]);

  return (
    <BrickModuleHubLayout
      title={t('production.title', { defaultValue: 'Production' })}
      subtitle={t('production.subtitle', {
        defaultValue: 'Track stock, production and daily\nplant activity in one place.',
      })}
      illustration={<ProductionHeaderIllustration width={118} height={104} />}
      showBack={true}
      onBack={() => router.back()}
      primaryAction={{
        label: t('production.record', { defaultValue: 'Record production' }),
        onPress: () => router.push('/production/new'),
      }}
      toolsHeading={t('production.toolsHeading', { defaultValue: 'Production tools' })}
      tools={PRODUCTION_TOOLS.map((tool) => ({
        id: tool.id,
        title: t(tool.titleKey, { defaultValue: tool.defaultTitle }),
        description: t(tool.descriptionKey, { defaultValue: tool.defaultDescription }),
        onPress: () => router.push(tool.route),
        icon: tool.icon,
        accentColor: tool.accentColor,
        tileBg: tool.tileBg,
        tileBorder: tool.tileBorder,
      }))}
      stockSection={{
        heading: t('production.finishedStock', { defaultValue: 'Finished stock' }),
        subtitle: t('production.finishedStockSubtitle', { defaultValue: 'Live finished inventory & quality health' }),
        badge: 'Live Stock',
        actionText: 'Ledger →',
        onActionPress: () => router.push('/production/ledger'),
        items: stockItems,
        defaultIcon: ({ size, color }) => <Layers size={size} color={color} strokeWidth={2.2} />,
        emptyText: t('production.noStock', { defaultValue: 'No finished stock recorded' }),
      }}
      refreshing={refreshing}
      onRefresh={handleRefresh}
    />
  );
}
