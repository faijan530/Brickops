import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { refreshOfflineProfile } from '@/core/sync/offline-profile';
import { refreshSyncSummary } from '@/core/sync/outbox';
import { Screen } from '@/design-system/components/Screen';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import {
  IconChevronRight,
  IconIsometricCube,
  IconProductionFactory,
  IconSalesInvoiceBadge,
  OperationsHeaderIllustration,
} from '@/design-system/components/BrickIcons';

interface OperationModuleItem {
  id: string;
  titleKey: string;
  defaultTitle: string;
  descriptionKey: string;
  defaultDescription: string;
  route: '/production' | '/inventory' | '/sales';
  icon: (props: { size: number; color: string }) => React.ReactElement;
  iconColor: string;
  iconBgColor: string;
}

const OPERATIONS_MODULES: OperationModuleItem[] = [
  {
    id: 'production',
    titleKey: 'operations.production',
    defaultTitle: 'Production',
    descriptionKey: 'operations.productionDescription',
    defaultDescription: 'Monitor production, output and performance.',
    route: '/production',
    icon: IconProductionFactory,
    iconColor: '#0D8A58',
    iconBgColor: '#E8F8F0',
  },
  {
    id: 'inventory',
    titleKey: 'operations.inventory',
    defaultTitle: 'Raw material & inventory',
    descriptionKey: 'operations.inventoryDescription',
    defaultDescription: 'Manage raw materials, stock levels and inventory.',
    route: '/inventory',
    icon: IconIsometricCube,
    iconColor: '#2563EB',
    iconBgColor: '#EFF6FF',
  },
  {
    id: 'sales',
    titleKey: 'operations.sales',
    defaultTitle: 'Sales & billing',
    descriptionKey: 'operations.salesDescription',
    defaultDescription: 'Create invoices, manage sales and billing activities.',
    route: '/sales',
    icon: IconSalesInvoiceBadge,
    iconColor: '#EA580C',
    iconBgColor: '#FFF4EC',
  },
];

export function OperationsScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const user = useAuthAccessStore((s) => s.user);
  const plantId = useAppStore((s) => s.activePlantId);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      if (user?.tenantId && user?.id) {
        const tasks: Promise<unknown>[] = [
          qc.invalidateQueries(),
          refreshSyncSummary(user.tenantId, user.id),
        ];
        if (plantId) {
          tasks.push(
            refreshOfflineProfile({
              tenantId: user.tenantId,
              userId: user.id,
              plantId,
            }),
          );
        }
        await Promise.allSettled(tasks);
      }
    } catch {
      // Graceful offline behavior
    } finally {
      setTimeout(() => setRefreshing(false), 450);
    }
  }, [qc, user, plantId]);

  return (
    <Screen
      style={styles.screenSafeArea}
      contentStyle={styles.screenContent}
      refreshing={refreshing}
      onRefresh={handleRefresh}
    >
      {/* 1. Mint Operations Header */}
      <BrickScreenHeader
        title={t('navigation.operations', { defaultValue: 'Operations' })}
        subtitle={t('operations.subtitle', {
          defaultValue: 'Manage core plant operations\nand day-to-day activities.',
        })}
        illustration={<OperationsHeaderIllustration width={112} height={102} />}
        delay={0}
      />

      {/* 2. Main Body Content */}
      <View style={styles.bodyContainer}>
        {/* Operations Module Cards */}
        <MotionView delay={40} duration={260} translateY={8}>
          <View style={styles.cardListContainer}>
            {OPERATIONS_MODULES.map((module) => (
              <OperationCard
                key={module.id}
                title={t(module.titleKey, { defaultValue: module.defaultTitle })}
                description={t(module.descriptionKey, { defaultValue: module.defaultDescription })}
                route={module.route}
                icon={module.icon}
                iconColor={module.iconColor}
                iconBgColor={module.iconBgColor}
              />
            ))}
          </View>
        </MotionView>
      </View>
    </Screen>
  );
}

interface OperationCardProps {
  title: string;
  description: string;
  route: '/production' | '/inventory' | '/sales';
  icon: (props: { size: number; color: string }) => React.ReactElement;
  iconColor: string;
  iconBgColor: string;
}

function OperationCard({
  title,
  description,
  route,
  icon: IconComponent,
  iconColor,
  iconBgColor,
}: OperationCardProps) {
  return (
    <PressableMotion
      style={styles.moduleCard}
      scaleOnPress={0.988}
      onPress={() => router.push(route)}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${description}`}
    >
      <View style={styles.cardLeft}>
        {/* Semantic Icon Tile */}
        <View style={[styles.iconTile, { backgroundColor: iconBgColor }]}>
          <IconComponent size={26} color={iconColor} />
        </View>

        {/* Subtle Vertical Divider */}
        <View style={styles.verticalDivider} />

        {/* Text Content */}
        <View style={styles.textContent}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.cardDescription} numberOfLines={2}>
            {description}
          </Text>
        </View>
      </View>

      {/* Emerald Chevron */}
      <View style={styles.chevronWrapper}>
        <IconChevronRight size={19} color="#0D8A58" />
      </View>
    </PressableMotion>
  );
}

const styles = StyleSheet.create({
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8F9FA',
    flexGrow: 1,
    gap: 0,
  },

  /* Body Container */
  bodyContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
    flexGrow: 1,
  },
  cardListContainer: {
    gap: 12,
  },
  moduleCard: {
    minHeight: 96,
    height: 100,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  cardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconTile: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verticalDivider: {
    width: 1,
    height: 48,
    backgroundColor: '#ECEEF2',
  },
  textContent: {
    flex: 1,
    justifyContent: 'center',
    paddingRight: 6,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.2,
    marginBottom: 3,
  },
  cardDescription: {
    fontSize: 13,
    fontWeight: '400',
    color: '#64748B',
    lineHeight: 18,
  },
  chevronWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 4,
  },
});
