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
import { BrickBrandFooter } from '@/design-system/components/BrickBrandFooter';
import {
  AccountsHeaderIllustration,
  IconCashierCard,
  IconChevronRight,
  IconExpensesReceipt,
  IconLabourGroup,
  IconReceivePayment,
  IconVendorPayment,
} from '@/design-system/components/BrickIcons';

interface AccountActionItem {
  id: string;
  labelKey: string;
  defaultLabel: string;
  route: '/customers' | '/vendors' | '/cashiers' | '/expenses' | '/expenses/new' | '/labour/payments';
  icon: (props: { size: number; color: string }) => React.ReactElement;
  iconColor: string;
  iconBgColor: string;
}

const ACCOUNT_ACTIONS: AccountActionItem[] = [
  {
    id: 'receive-payment',
    labelKey: 'customers.receivePayment',
    defaultLabel: 'Receive payment',
    route: '/customers',
    icon: IconReceivePayment,
    iconColor: '#0D8A58',
    iconBgColor: '#E8F8F0',
  },
  {
    id: 'vendor-payment',
    labelKey: 'vendors.payVendor',
    defaultLabel: 'Pay vendor',
    route: '/vendors',
    icon: IconVendorPayment,
    iconColor: '#2563EB',
    iconBgColor: '#EFF6FF',
  },
  {
    id: 'labour-payment',
    labelKey: 'labour.payLabour',
    defaultLabel: 'Labour payments',
    route: '/labour/payments',
    icon: IconLabourGroup,
    iconColor: '#0D9488',
    iconBgColor: '#E6FAF8',
  },
  {
    id: 'record-expense',
    labelKey: 'expenses.record',
    defaultLabel: 'Record expense',
    route: '/expenses/new',
    icon: IconExpensesReceipt,
    iconColor: '#EA580C',
    iconBgColor: '#FFF4EC',
  },
  {
    id: 'cashier-settlement',
    labelKey: 'cashiers.manage',
    defaultLabel: 'Cashier settlement',
    route: '/cashiers',
    icon: IconCashierCard,
    iconColor: '#7C3AED',
    iconBgColor: '#F5F3FF',
  },
];

export function AccountsScreen() {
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
      {/* 1. Reusable Mint Header */}
      <BrickScreenHeader
        title={t('navigation.accounts', { defaultValue: 'Accounts' })}
        subtitle={t('accounts.subtitle', {
          defaultValue: 'Manage all payments, expenses and\naccounting activities.',
        })}
        illustration={<AccountsHeaderIllustration width={108} height={98} />}
        delay={0}
      />

      {/* 2. Main Body Content */}
      <View style={styles.bodyContainer}>
        {/* Action List (5 Compact Cards) */}
        <MotionView delay={40} duration={260} translateY={8}>
          <View style={styles.actionListContainer}>
            {ACCOUNT_ACTIONS.map((action) => (
              <AccountActionCard
                key={action.id}
                label={t(action.labelKey, { defaultValue: action.defaultLabel })}
                route={action.route}
                icon={action.icon}
                iconColor={action.iconColor}
                iconBgColor={action.iconBgColor}
              />
            ))}
          </View>
        </MotionView>

        {/* 3. Reusable BrickOps Brand Section */}
        <BrickBrandFooter delay={80} />
      </View>
    </Screen>
  );
}

interface AccountActionCardProps {
  label: string;
  route: '/customers' | '/vendors' | '/cashiers' | '/expenses' | '/expenses/new' | '/labour/payments';
  icon: (props: { size: number; color: string }) => React.ReactElement;
  iconColor: string;
  iconBgColor: string;
}

function AccountActionCard({
  label,
  route,
  icon: IconComponent,
  iconColor,
  iconBgColor,
}: AccountActionCardProps) {
  return (
    <PressableMotion
      style={styles.actionCard}
      scaleOnPress={0.985}
      onPress={() => router.push(route)}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View style={styles.cardLeft}>
        <View style={[styles.iconTile, { backgroundColor: iconBgColor }]}>
          <IconComponent size={23} color={iconColor} />
        </View>
        <Text style={styles.cardLabel} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <View style={styles.chevronWrapper}>
        <IconChevronRight size={18} color="#0D8A58" />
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
    paddingTop: 14,
    paddingBottom: 96,
    flexGrow: 1,
    gap: 12,
  },
  actionListContainer: {
    gap: 11,
  },
  actionCard: {
    height: 78,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    paddingHorizontal: 16,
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
    gap: 14,
    flex: 1,
  },
  iconTile: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardLabel: {
    fontSize: 15.5,
    fontWeight: '600',
    color: '#0F172A',
    letterSpacing: -0.2,
    flex: 1,
  },
  chevronWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 8,
  },
});

