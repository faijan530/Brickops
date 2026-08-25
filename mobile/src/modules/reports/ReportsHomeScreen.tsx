import React, { useState } from 'react';
import { Dimensions, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { BrickBottomNav } from '@/design-system/components/BrickBottomNav';
import { BrickDatePickerModal } from '@/design-system/components/BrickDatePickerModal';
import {
  IconCalendar,
  IconCart,
  IconCashRegister,
  IconChevronDown,
  IconChevronRight,
  IconFactory,
  IconHandRupeePayment,
  IconIndianRupee,
  IconIsometricCube,
  IconLabourWorkerOutline,
  IconPeopleCustomersOutline,
  IconShoppingBag,
  IconVendorPayments,
  IconVendorsHandshakeOutline,
  IconWallet,
  ReportsHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import type { ReportType } from './api';

interface ReportCategory {
  type: ReportType;
  titleKey: string;
  defaultTitle: string;
  descKey: string;
  defaultDesc: string;
  descLine1: string;
  descLine2?: string;
  icon: (props: { size: number; color: string }) => React.ReactElement;
  iconColor: string;
  iconBg: string;
}

const REPORT_CATEGORIES: ReportCategory[] = [
  {
    type: 'production',
    titleKey: 'reports.production',
    defaultTitle: 'Production',
    descKey: 'reports.productionDesc',
    defaultDesc: 'Production summary and analysis',
    descLine1: 'Production summary',
    descLine2: 'and analysis',
    icon: (props) => <IconFactory {...props} />,
    iconColor: '#0D8A58',
    iconBg: '#E8F8F0',
  },
  {
    type: 'inventory',
    titleKey: 'reports.inventory',
    defaultTitle: 'Inventory',
    descKey: 'reports.inventoryDesc',
    defaultDesc: 'Stock levels and movement',
    descLine1: 'Stock levels and',
    descLine2: 'movement',
    icon: (props) => <IconIsometricCube {...props} />,
    iconColor: '#2563EB',
    iconBg: '#EFF6FF',
  },
  {
    type: 'sales',
    titleKey: 'reports.sales',
    defaultTitle: 'Sales',
    descKey: 'reports.salesDesc',
    defaultDesc: 'Sales summary and trends',
    descLine1: 'Sales summary',
    descLine2: 'and trends',
    icon: (props) => <IconCart {...props} />,
    iconColor: '#EA580C',
    iconBg: '#FFF7ED',
  },
  {
    type: 'financial',
    titleKey: 'reports.financial',
    defaultTitle: 'Financial',
    descKey: 'reports.financialDesc',
    defaultDesc: 'Financial overview and insights',
    descLine1: 'Financial overview',
    descLine2: 'and insights',
    icon: (props) => <IconIndianRupee {...props} />,
    iconColor: '#0D8A58',
    iconBg: '#E8F8F0',
  },
  {
    type: 'expenses',
    titleKey: 'reports.expenses',
    defaultTitle: 'Expenses',
    descKey: 'reports.expensesDesc',
    defaultDesc: 'Expense summary and analysis',
    descLine1: 'Expense summary',
    descLine2: 'and analysis',
    icon: (props) => <IconWallet {...props} />,
    iconColor: '#7C3AED',
    iconBg: '#F5F3FF',
  },
  {
    type: 'customers',
    titleKey: 'reports.customers',
    defaultTitle: 'Customers',
    descKey: 'reports.customersDesc',
    defaultDesc: 'Customer activity and summary',
    descLine1: 'Customer activity',
    descLine2: 'and summary',
    icon: (props) => <IconPeopleCustomersOutline {...props} />,
    iconColor: '#2563EB',
    iconBg: '#EFF6FF',
  },
  {
    type: 'vendors',
    titleKey: 'reports.vendors',
    defaultTitle: 'Vendors',
    descKey: 'reports.vendorsDesc',
    defaultDesc: 'Vendor activity and summary',
    descLine1: 'Vendor activity',
    descLine2: 'and summary',
    icon: (props) => <IconVendorsHandshakeOutline {...props} />,
    iconColor: '#EA580C',
    iconBg: '#FFF7ED',
  },
  {
    type: 'labour',
    titleKey: 'reports.labour',
    defaultTitle: 'Labour',
    descKey: 'reports.labourDesc',
    defaultDesc: 'Labour cost and performance',
    descLine1: 'Labour cost and',
    descLine2: 'performance',
    icon: (props) => <IconLabourWorkerOutline {...props} />,
    iconColor: '#0D8A58',
    iconBg: '#E8F8F0',
  },
  {
    type: 'cashiers',
    titleKey: 'reports.cashiers',
    defaultTitle: 'Cashiers',
    descKey: 'reports.cashiersDesc',
    defaultDesc: 'Cashier transactions and summary',
    descLine1: 'Cashier transactions',
    descLine2: 'and summary',
    icon: (props) => <IconCashRegister {...props} />,
    iconColor: '#7C3AED',
    iconBg: '#F5F3FF',
  },
  {
    type: 'purchases',
    titleKey: 'reports.purchases',
    defaultTitle: 'Purchases',
    descKey: 'reports.purchasesDesc',
    defaultDesc: 'Purchase summary and analysis',
    descLine1: 'Purchase summary',
    descLine2: 'and analysis',
    icon: (props) => <IconShoppingBag {...props} />,
    iconColor: '#2563EB',
    iconBg: '#EFF6FF',
  },
  {
    type: 'collections',
    titleKey: 'reports.collections',
    defaultTitle: 'Collections',
    descKey: 'reports.collectionsDesc',
    defaultDesc: 'Collections and payments received',
    descLine1: 'Collections and',
    descLine2: 'payments',
    icon: (props) => <IconHandRupeePayment {...props} />,
    iconColor: '#EA580C',
    iconBg: '#FFF7ED',
  },
  {
    type: 'vendor-payments',
    titleKey: 'reports.vendorPayments',
    defaultTitle: 'Vendor Payments',
    descKey: 'reports.vendorPaymentsDesc',
    defaultDesc: 'Vendor payments and disbursements',
    descLine1: 'Vendor payments',
    descLine2: 'and payouts',
    icon: (props) => <IconVendorPayments {...props} />,
    iconColor: '#7C3AED',
    iconBg: '#F5F3FF',
  },
];

const INITIAL_VISIBLE_COUNT = 6;

export function ReportsHomeScreen() {
  const { t } = useTranslation();
  const [showAll, setShowAll] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const now = new Date();
    return now.toISOString().slice(0, 10);
  });

  const visibleCategories = showAll ? REPORT_CATEGORIES : REPORT_CATEGORIES.slice(0, INITIAL_VISIBLE_COUNT);
  const remainingCount = REPORT_CATEGORIES.length - INITIAL_VISIBLE_COUNT;

  return (
    <View style={styles.outerContainer}>
      <Screen style={styles.screenSafeArea} contentStyle={styles.screenContent}>
        {/* 1. Reusable Mint Screen Header */}
        <BrickScreenHeader
          title={t('reports.title', { defaultValue: 'Reports' })}
          subtitle={t('reports.subtitle', {
            defaultValue: 'Analyze your business performance\nwith detailed reports and insights.',
          })}
          illustration={<ReportsHeaderIllustration width={128} height={102} />}
          delay={0}
        />

        <View style={styles.mainContainer}>
          {/* 2. Current Month Selector */}
          <MotionView delay={30} duration={260} translateY={4}>
            <PressableMotion
              scaleOnPress={0.97}
              style={styles.monthSelectorButton}
              onPress={() => setShowDatePicker(true)}
              accessibilityRole="button"
              accessibilityLabel={t('reports.currentMonth', { defaultValue: 'Current month' })}
            >
              <IconCalendar size={18} color="#0D8A58" />
              <Text style={styles.monthSelectorText}>
                {t('reports.currentMonth', { defaultValue: 'Current month' })}
              </Text>
              <IconChevronDown size={15} color="#0D8A58" />
            </PressableMotion>
          </MotionView>

          {/* 3. Two-Column Report Categories Grid */}
          <MotionView delay={50} duration={260} translateY={6}>
            <View style={styles.gridContainer}>
              {visibleCategories.map((item) => {
                const IconComponent = item.icon;
                const title = t(item.titleKey, { defaultValue: item.defaultTitle });
                const description = t(item.descKey, { defaultValue: item.defaultDesc });

                return (
                  <PressableMotion
                    key={item.type}
                    scaleOnPress={0.97}
                    style={styles.reportCardHalfWidth}
                    onPress={() =>
                      router.push({
                        pathname: '/reports/[type]',
                        params: { type: item.type },
                      })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`${title}, ${description}`}
                  >
                    <View style={[styles.cardIconTile, { backgroundColor: item.iconBg }]}>
                      <IconComponent size={22} color={item.iconColor} />
                    </View>

                    <View style={styles.cardTextContent}>
                      <Text
                        style={styles.cardTitle}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.85}
                      >
                        {title}
                      </Text>
                      <View style={styles.cardDescColumn}>
                        <Text style={styles.cardDescLine} numberOfLines={1}>
                          {item.descLine1}
                        </Text>
                        {item.descLine2 ? (
                          <Text style={styles.cardDescLine} numberOfLines={1}>
                            {item.descLine2}
                          </Text>
                        ) : null}
                      </View>
                    </View>

                    <View style={styles.chevronWrapper}>
                      <IconChevronRight size={14} color="#0D8A58" />
                    </View>
                  </PressableMotion>
                );
              })}
            </View>

            {/* 4. Show More / Show Less Toggle Button */}
            <PressableMotion
              scaleOnPress={0.97}
              style={styles.toggleMoreButton}
              onPress={() => setShowAll((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel={
                showAll
                  ? t('reports.showLess', { defaultValue: 'Show less' })
                  : t('reports.showMore', { count: remainingCount, defaultValue: `Show more (${remainingCount})` })
              }
            >
              <Text style={styles.toggleMoreText}>
                {showAll
                  ? t('reports.showLess', { defaultValue: 'Show less' })
                  : t('reports.showMore', { count: remainingCount, defaultValue: `Show more (${remainingCount})` })}
              </Text>
              <View style={[styles.toggleChevronWrapper, showAll && styles.toggleChevronRotated]}>
                <IconChevronDown size={16} color="#0D8A58" />
              </View>
            </PressableMotion>
          </MotionView>
        </View>
      </Screen>

      {/* 5. Bottom Navigation Bar */}
      <BrickBottomNav activeTab="more" />

      {/* 6. Date Picker Modal */}
      <BrickDatePickerModal
        visible={showDatePicker}
        onClose={() => setShowDatePicker(false)}
        title={t('reports.currentMonth', { defaultValue: 'Current month' })}
        selectedDate={selectedDate}
        onSelectDate={(dateStr) => {
          setSelectedDate(dateStr);
          setShowDatePicker(false);
        }}
      />
    </View>
  );
}

const screenWidth = Dimensions.get('window').width;
const cardGutter = 12;
const cardGap = 8;
const halfCardWidth = Math.floor((screenWidth - cardGutter * 2 - cardGap) / 2);

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: '#C8EAD9',
  },
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8FAFC',
    flexGrow: 1,
    gap: 0,
    paddingBottom: 96,
  },
  mainContainer: {
    paddingHorizontal: cardGutter,
    paddingTop: 12,
    paddingBottom: 24,
    maxWidth: 600,
    width: '100%',
    alignSelf: 'center',
  },
  monthSelectorButton: {
    width: 196,
    height: 46,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.08)',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 14,
    elevation: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    marginBottom: 16,
    marginLeft: 2,
  },
  monthSelectorText: {
    color: '#07152F',
    fontSize: 14.5,
    fontWeight: '600',
    marginLeft: 8,
    marginRight: 'auto',
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: cardGap,
  },
  reportCardHalfWidth: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.05)',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.035,
    shadowRadius: 14,
    elevation: 2,
    flexDirection: 'row',
    alignItems: 'center',
    width: halfCardWidth > 0 ? halfCardWidth : '48.5%',
    minHeight: 114,
    paddingLeft: 8,
    paddingRight: 6,
    paddingVertical: 12,
  },
  cardIconTile: {
    width: 40,
    height: 40,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardTextContent: {
    flex: 1,
    marginLeft: 7,
    marginRight: 2,
    justifyContent: 'center',
  },
  cardTitle: {
    color: '#07152F',
    fontSize: 14.5,
    fontWeight: '700',
    marginBottom: 2,
    letterSpacing: -0.2,
  },
  cardDescColumn: {
    flexDirection: 'column',
    gap: 1,
  },
  cardDescLine: {
    color: '#64748B',
    fontSize: 10.8,
    fontWeight: '400',
    lineHeight: 14.5,
  },
  chevronWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginRight: 2,
  },
  toggleMoreButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.08)',
    paddingVertical: 11,
    paddingHorizontal: 20,
    marginTop: 16,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  toggleMoreText: {
    color: '#0D8A58',
    fontSize: 14,
    fontWeight: '700',
    marginRight: 6,
  },
  toggleChevronWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleChevronRotated: {
    transform: [{ rotate: '180deg' }],
  },
});
