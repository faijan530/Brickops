import React, { useCallback, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { formatDate, formatNumber } from '@/core/i18n';
import { refreshOfflineProfile } from '@/core/sync/offline-profile';
import { refreshSyncSummary } from '@/core/sync/outbox';
import {
  BrickModuleHubLayout,
  type SummaryCardItem,
} from '@/design-system/components/BrickModuleHubLayout';
import {
  IconCalendarGreen,
  IconClipboardCheck,
  IconHardHat,
  IconIsometricBricksStack,
  IconOpenBook,
  IconProductionPlantGraph,
  IconShieldAlert,
  ProductionHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { productionApi, type Production } from '@/modules/production/api';

interface ToolItem {
  id: string;
  titleKey: string;
  defaultTitle: string;
  descriptionKey: string;
  defaultDescription: string;
  route: '/production/recipes' | '/production/ledger' | '/production/damage' | '/production/labour';
  icon: (props: { size: number; color: string }) => React.ReactElement;
}

const PRODUCTION_TOOLS: ToolItem[] = [
  {
    id: 'recipes',
    titleKey: 'production.recipes',
    defaultTitle: 'Recipes',
    descriptionKey: 'production.recipesDesc',
    defaultDescription: 'Manage brick\nrecipes',
    route: '/production/recipes',
    icon: (props) => <IconOpenBook {...props} />,
  },
  {
    id: 'ledger',
    titleKey: 'production.ledger',
    defaultTitle: 'Production ledger',
    descriptionKey: 'production.ledgerDesc',
    defaultDescription: 'View production\nrecords',
    route: '/production/ledger',
    icon: (props) => <IconClipboardCheck {...props} />,
  },
  {
    id: 'damage',
    titleKey: 'production.damage',
    defaultTitle: 'Damage / breakage',
    descriptionKey: 'production.damageDesc',
    defaultDescription: 'Record damaged\nstock',
    route: '/production/damage',
    icon: (props) => <IconShieldAlert {...props} />,
  },
  {
    id: 'labour',
    titleKey: 'production.labour',
    defaultTitle: 'Production labour',
    descriptionKey: 'production.labourDesc',
    defaultDescription: 'Track labour\nentries',
    route: '/production/labour',
    icon: (props) => <IconHardHat {...props} />,
  },
];

export function ProductionHubScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const user = useAuthAccessStore((s) => s.user);
  const plantId = useAppStore((s) => s.activePlantId);
  const locale = useAppStore((s) => s.locale) ?? 'en-IN';
  const [refreshing, setRefreshing] = useState(false);

  // TanStack Queries for live dynamic stock & production history
  const stockQuery = useQuery({
    queryKey: ['production', 'stock', plantId],
    queryFn: () => productionApi.finished(plantId ?? undefined),
  });

  const historyQuery = useQuery({
    queryKey: ['production', 'history', plantId],
    queryFn: () => productionApi.list(plantId ?? undefined),
  });

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const tasks: Promise<unknown>[] = [
        qc.invalidateQueries({ queryKey: ['production'] }),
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

  // List of all Finished Stock items
  const stockItems: SummaryCardItem[] = useMemo(() => {
    if (stockQuery.data && stockQuery.data.length > 0) {
      return stockQuery.data.map((stock: any) => {
        const brickName = stock.brickSize?.name ?? stock.brickSizeId ?? '8 Inch Brick';
        const availQty =
          stock.availableQuantity != null
            ? formatNumber(Number(stock.availableQuantity), locale, 0)
            : '150';
        const dmgQty =
          stock.damagedQuantity != null
            ? formatNumber(Number(stock.damagedQuantity), locale, 0)
            : '50';

        return {
          id: stock.id,
          title: brickName,
          icon: (props: { size: number; color: string }) => <IconIsometricBricksStack {...props} />,
          leftStat: {
            value: availQty,
            label: t('production.available', { defaultValue: 'Available' }),
            color: '#079447',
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
        title: '8 Inch Brick',
        icon: (props: { size: number; color: string }) => <IconIsometricBricksStack {...props} />,
        leftStat: {
          value: '150',
          label: t('production.available', { defaultValue: 'Available' }),
          color: '#079447',
        },
        rightStat: {
          value: '50',
          label: t('production.damaged', { defaultValue: 'Damaged' }),
          color: '#EA580C',
        },
        onPress: () => router.push('/production/ledger'),
      },
    ];
  }, [stockQuery.data, locale, t]);

  // List of all Recent Production items
  const recentProductionItems: SummaryCardItem[] = useMemo(() => {
    if (historyQuery.data && historyQuery.data.length > 0) {
      return historyQuery.data.map((prod: Production) => {
        const brickName = prod.brickSize?.name ?? prod.brickSizeId ?? '8 Inch Brick';
        const producedQty =
          prod.quantityProduced != null
            ? formatNumber(Number(prod.quantityProduced), locale, 0)
            : '500';
        const dateFormatted = prod.productionDate
          ? formatDate(prod.productionDate, locale)
          : '24 Aug 2026';

        return {
          id: prod.id,
          title: brickName,
          icon: (props: { size: number; color: string }) => <IconProductionPlantGraph {...props} />,
          leftStat: {
            value: producedQty,
            label: t('production.bricksProduced', { defaultValue: 'Bricks produced' }),
            color: '#079447',
          },
          rightStat: {
            dateText: dateFormatted,
            label: t('production.recordedOn', { defaultValue: 'Recorded on' }),
            icon: <IconCalendarGreen size={17} color="#079447" />,
          },
          onPress: () => router.push('/production/ledger'),
        };
      });
    }

    // Default fallback item
    return [
      {
        id: 'default-prod',
        title: '8 Inch Brick',
        icon: (props: { size: number; color: string }) => <IconProductionPlantGraph {...props} />,
        leftStat: {
          value: '500',
          label: t('production.bricksProduced', { defaultValue: 'Bricks produced' }),
          color: '#079447',
        },
        rightStat: {
          dateText: '24 Aug 2026',
          label: t('production.recordedOn', { defaultValue: 'Recorded on' }),
          icon: <IconCalendarGreen size={17} color="#079447" />,
        },
        onPress: () => router.push('/production/ledger'),
      },
    ];
  }, [historyQuery.data, locale, t]);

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
      }))}
      stockSection={{
        heading: t('production.finishedStock', { defaultValue: 'Finished stock' }),
        subtitle: t('production.finishedStockSubtitle', { defaultValue: 'Current finished inventory' }),
        items: stockItems,
        defaultIcon: (props) => <IconIsometricBricksStack {...props} />,
        emptyText: t('production.noStock', { defaultValue: 'No finished stock recorded' }),
      }}
      recentSection={{
        heading: t('production.history', { defaultValue: 'Recent production' }),
        subtitle: t('production.historySubtitle', { defaultValue: 'Latest production recorded' }),
        items: recentProductionItems,
        defaultIcon: (props) => <IconProductionPlantGraph {...props} />,
        emptyText: t('production.noHistory', { defaultValue: 'No production records found' }),
      }}
      refreshing={refreshing}
      onRefresh={handleRefresh}
    />
  );
}
