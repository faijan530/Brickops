import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { formatCurrencyINR, formatNumber } from '@/core/i18n';
import { useAppStore } from '@/core/state/app-store';
import {
  IconTrendingUp,
  IconWallet,
  IconUser,
  IconStore,
  IconFactory,
  IconCubes,
  IconReceipt,
  IconCart,
  IconUsers,
  IconBox,
  IconWorker,
} from '@/design-system/components/BrickIcons';
import { PressableMotion } from '@/design-system/motion/BrickMotion';
import type { DashboardCardModel } from './model';

interface KpiCardConfig {
  renderIcon: (color: string, size: number) => React.ReactNode;
  color: string;
  bgColor: string;
}

const cardConfigMap: Record<string, KpiCardConfig> = {
  sales: {
    renderIcon: (color, size) => <IconTrendingUp color={color} size={size} />,
    color: '#10B981',
    bgColor: '#ECFDF5',
  },
  collections: {
    renderIcon: (color, size) => <IconWallet color={color} size={size} />,
    color: '#10B981',
    bgColor: '#ECFDF5',
  },
  customerDue: {
    renderIcon: (color, size) => <IconUser color={color} size={size} />,
    color: '#F97316',
    bgColor: '#FFF7ED',
  },
  vendorPayable: {
    renderIcon: (color, size) => <IconStore color={color} size={size} />,
    color: '#F97316',
    bgColor: '#FFF7ED',
  },
  production: {
    renderIcon: (color, size) => <IconFactory color={color} size={size} />,
    color: '#3B82F6',
    bgColor: '#EFF6FF',
  },
  finishedStock: {
    renderIcon: (color, size) => <IconCubes color={color} size={size} />,
    color: '#A855F7',
    bgColor: '#FAF5FF',
  },
  expenses: {
    renderIcon: (color, size) => <IconReceipt color={color} size={size} />,
    color: '#F43F5E',
    bgColor: '#FFF1F2',
  },
  purchases: {
    renderIcon: (color, size) => <IconCart color={color} size={size} />,
    color: '#3B82F6',
    bgColor: '#EFF6FF',
  },
  labourOutstanding: {
    renderIcon: (color, size) => <IconUsers color={color} size={size} />,
    color: '#A855F7',
    bgColor: '#FAF5FF',
  },
  cashier: {
    renderIcon: (color, size) => <IconWallet color={color} size={size} />,
    color: '#10B981',
    bgColor: '#ECFDF5',
  },
  lowStock: {
    renderIcon: (color, size) => <IconBox color={color} size={size} />,
    color: '#F59E0B',
    bgColor: '#FFFBEB',
  },
  labourCost: {
    renderIcon: (color, size) => <IconWorker color={color} size={size} />,
    color: '#F43F5E',
    bgColor: '#FFF1F2',
  },
};

const defaultConfig: KpiCardConfig = {
  renderIcon: (color, size) => <IconTrendingUp color={color} size={size} />,
  color: '#10B981',
  bgColor: '#ECFDF5',
};

export function KpiCard({ card, label }: { card: DashboardCardModel; label: string }) {
  const locale = useAppStore((state) => state.locale) ?? 'en-IN';
  const config = cardConfigMap[card.key] ?? defaultConfig;
  const formattedValue = card.money ? formatCurrencyINR(card.value, locale) : formatNumber(card.value, locale);
  const changePercentage = card.changePct != null ? `${card.changePct.toFixed(2)}%` : '0.00%';

  return (
    <PressableMotion style={styles.card} scaleOnPress={0.985}>
      <View style={styles.topRow}>
        <View style={[styles.iconTile, { backgroundColor: config.bgColor }]}>
          {config.renderIcon(config.color, 20)}
        </View>
        <View style={styles.labelValueContainer}>
          <Text style={styles.label} numberOfLines={1}>{label}</Text>
          <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
            {formattedValue}
          </Text>
        </View>
      </View>

      <View style={styles.spacer} />

      <View style={styles.bottomRow}>
        <Text style={styles.comparisonLabel}>
          {card.comparisonLabel ?? 'vs yesterday'}
        </Text>
        <Text style={[styles.percentage, { color: config.color }]}>
          {changePercentage}
        </Text>
      </View>
    </PressableMotion>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '48.6%',
    minHeight: 114,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 11,
    justifyContent: 'space-between',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconTile: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelValueContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  label: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 15,
  },
  value: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginTop: 1,
  },
  spacer: {
    flex: 1,
    minHeight: 6,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 2,
  },
  comparisonLabel: {
    color: '#64748B',
    fontSize: 10.5,
    fontWeight: '500',
  },
  percentage: {
    fontSize: 11.5,
    fontWeight: '700',
  },
});
